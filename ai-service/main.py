"""Consultative AI service for the ORVEX wholesale cap marketplace.

This service never writes to Laravel's database. Recommendations and analytics
are returned to a caller, which must use Laravel's API for any mutation.
"""

from collections import Counter
from io import BytesIO
from typing import Annotated, Any
import math
import re

from fastapi import FastAPI, File, HTTPException, UploadFile
from pydantic import BaseModel, Field

try:
    import pandas as pd
except ImportError:  # pragma: no cover - optional in lightweight deployments
    pd = None

app = FastAPI(
    title="ORVEX AI B2B",
    version="1.1.0",
    description="RAG consultivo, rotación de inventario y OCR de facturas.",
)


class Product(BaseModel):
    id: int
    name: str
    reference: str
    category: str
    description: str = ""
    stock: int = Field(ge=0)


class SearchRequest(BaseModel):
    query: str = Field(min_length=2, max_length=300)
    products: list[Product] = Field(default_factory=list)
    limit: int = Field(default=8, ge=1, le=50)


class StockMovement(BaseModel):
    reference: str
    date: str
    quantity_sold: int = Field(ge=0)
    average_stock: float = Field(gt=0)


def _tokens(value: str) -> set[str]:
    return set(re.findall(r"[a-záéíóúñü0-9]+", value.lower()))


def _normalize_text(value: str) -> str:
    return " ".join(re.findall(r"[a-záéíóúñü0-9]+", value.lower()))


@app.get("/health", tags=["system"])
def health() -> dict[str, str]:
    return {"status": "ok", "service": "orvex-ai"}


@app.post("/rag/search", tags=["rag"])
def semantic_search(payload: SearchRequest) -> dict[str, Any]:
    """Rank the supplied Laravel catalog without persisting or changing it."""
    query = payload.query.strip()
    query_norm = _normalize_text(query)
    query_tokens = _tokens(query)
    ranked: list[dict[str, Any]] = []
    max_raw = 0.0

    for product in payload.products:
        ref_norm = _normalize_text(product.reference)
        name_norm = _normalize_text(product.name)
        category_norm = _normalize_text(product.category)
        desc_norm = _normalize_text(product.description)
        searchable = _tokens(f"{product.name} {product.reference} {product.category} {product.description}")

        raw = 0.0
        reasons: list[str] = []

        if query_norm and (query_norm == ref_norm or query_norm == name_norm):
            raw += 10.0
            reasons.append("coincidencia exacta")
        if query_norm and ref_norm and (query_norm in ref_norm or ref_norm in query_norm):
            raw += 6.0
            reasons.append("coincide con referencia/SKU")
        if query_norm and name_norm and query_norm in name_norm:
            raw += 4.0
            reasons.append("coincide con nombre")

        token_overlap = query_tokens & searchable
        overlap_ratio = (len(token_overlap) / max(len(query_tokens), 1)) if query_tokens else 0.0
        raw += overlap_ratio * 4.0
        if token_overlap:
            reasons.append("coincidencia léxica")

        category_tokens = query_tokens & _tokens(product.category)
        if category_tokens:
            raw += (len(category_tokens) / max(len(query_tokens), 1)) * 2.0
            reasons.append("coincide con categoría")

        name_tokens = query_tokens & _tokens(product.name)
        if name_tokens:
            raw += (len(name_tokens) / max(len(query_tokens), 1)) * 1.5

        if product.stock > 0:
            raw += 0.75
            reasons.append("disponible en stock")
        else:
            raw *= 0.65
            reasons.append("sin stock (menor prioridad)")

        if raw <= 0:
            continue

        # Deduplicate reasons preserving order.
        seen: set[str] = set()
        reason_list = []
        for reason in reasons:
            if reason not in seen:
                seen.add(reason)
                reason_list.append(reason)

        max_raw = max(max_raw, raw)
        ranked.append({
            "product": product.model_dump(),
            "score": round(raw, 4),
            "_raw": raw,
            "recommendation_reason": ", ".join(reason_list[:3]) if reason_list else "coincidencia relevante",
            "in_stock": product.stock > 0,
        })

    ranked.sort(key=lambda result: (result["_raw"], result["in_stock"], -result["product"]["id"]), reverse=True)
    for item in ranked:
        normalized = (item["_raw"] / max_raw) if max_raw > 0 else 0.0
        item["score"] = round(min(1.0, normalized), 4)
        item["match_score"] = item["score"]
        del item["_raw"]

    return {"query": payload.query, "results": ranked[: payload.limit], "consultative": True}


def _risk_level(days_of_cover: float) -> str:
    if days_of_cover <= 7:
        return "critical"
    if days_of_cover <= 21:
        return "warning"
    return "healthy"


@app.post("/analytics/stock-rotation", tags=["analytics"])
def stock_rotation(movements: list[StockMovement]) -> dict[str, Any]:
    if pd is None:
        raise HTTPException(status_code=503, detail="pandas no está instalado en el servicio de IA")
    if not movements:
        return {"items": [], "consultative": True}
    frame = pd.DataFrame([movement.model_dump() for movement in movements])
    frame["quantity_sold"] = frame["quantity_sold"].clip(lower=0)
    frame["average_stock"] = frame["average_stock"].clip(lower=0.0001)
    frame["rotation"] = frame["quantity_sold"] / frame["average_stock"]
    # Days of cover based on observed 30-day window velocity.
    frame["days_of_cover"] = (frame["average_stock"] / frame["quantity_sold"].clip(lower=1)) * 30
    frame["risk_level"] = frame["days_of_cover"].apply(lambda value: _risk_level(float(value)))

    def _recommended(row: Any) -> int:
        daily_demand = float(row["quantity_sold"]) / 30.0
        target_stock = daily_demand * 30.0
        needed = target_stock - float(row["average_stock"])
        return int(max(0, math.ceil(needed)))

    frame["recommended_restock_qty"] = frame.apply(_recommended, axis=1)

    result = frame[[
        "reference",
        "rotation",
        "days_of_cover",
        "risk_level",
        "recommended_restock_qty",
    ]].round({"rotation": 2, "days_of_cover": 2}).to_dict("records")

    # Ensure native Python types for JSON.
    normalized: list[dict[str, Any]] = []
    for item in result:
        normalized.append({
            "reference": str(item.get("reference", "")),
            "rotation": float(item.get("rotation", 0.0)),
            "days_of_cover": float(item.get("days_of_cover", 0.0)),
            "risk_level": str(item.get("risk_level", "healthy")),
            "recommended_restock_qty": int(item.get("recommended_restock_qty", 0)),
        })

    return {"items": normalized, "consultative": True}


@app.post("/analytics/invoice-ocr", tags=["analytics"])
async def invoice_ocr(file: Annotated[UploadFile, File(description="Imagen o PDF de factura")]) -> dict[str, Any]:
    """Extract text only; invoice approval remains a Laravel responsibility."""
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="La factura está vacía")
    try:
        import pytesseract
        from PIL import Image
        text = pytesseract.image_to_string(Image.open(BytesIO(content)))
    except ImportError as error:
        raise HTTPException(status_code=503, detail="OCR no disponible: instala pytesseract y Pillow") from error
    except Exception as error:
        raise HTTPException(status_code=422, detail="No se pudo leer la imagen de la factura") from error
    return {"filename": file.filename, "text": text, "consultative": True}
