
const rels = [
  ['users','stores'],['users','commissioner_store_assignments'],['stores','commissioner_store_assignments'],
  ['product_categories','products'],['products','product_volume_prices'],['products','product_price_history'],
  ['products','product_stock_movements'],['stores','store_inventory'],['products','store_inventory'],
  ['store_inventory','store_inventory_movements'],['stores','store_orders'],['store_orders','store_order_items'],
  ['users','orders'],['orders','order_items'],['orders','receipts'],
  ['users','quote_requests'],['quote_requests','quote_request_items'],['orders','return_requests'],
  ['users','saved_lists'],['saved_lists','saved_list_items'],
  ['product_categories','campaigns'],['users','user_activity_notifications']
];
function draw(){
  const svg=document.getElementById('relations');
  const grid=document.getElementById('grid');
  const base=grid.getBoundingClientRect();
  svg.setAttribute('viewBox',`0 0 ${grid.scrollWidth} ${grid.scrollHeight}`);
  svg.innerHTML='';
  rels.forEach(([a,b])=>{
    const ea=document.querySelector(`[data-table="${a}"]`), eb=document.querySelector(`[data-table="${b}"]`);
    if(!ea||!eb) return;
    const ra=ea.getBoundingClientRect(), rb=eb.getBoundingClientRect();
    let x1=ra.right-base.left, y1=ra.top+ra.height/2-base.top;
    let x2=rb.left-base.left, y2=rb.top+rb.height/2-base.top;
    if(x2<x1){ x1=ra.left-base.left; x2=rb.right-base.left; }
    const dx=Math.max(30,Math.abs(x2-x1)*0.45);
    const p=document.createElementNS('http://www.w3.org/2000/svg','path');
    p.setAttribute('d',`M ${x1} ${y1} C ${x1+dx} ${y1}, ${x2-dx} ${y2}, ${x2} ${y2}`);
    svg.appendChild(p);
  });
}
window.addEventListener('load',draw);

// Datos en vivo desde la API pública del proyecto
(async () => {
  try {
    const res = await fetch('/api/products');
    const data = await res.json();
    const products = data.products || [];
    const brands = new Set(products.map(p => p.brand).filter(Boolean));
    document.getElementById('kpi-products').textContent = products.length;
    document.getElementById('kpi-brands').textContent = brands.size;
    const rows = products.slice(0, 10).map(p => {
      const price = p.country_prices?.Colombia ?? p.base_price_cop ?? null;
      const formatted = price === null ? 'Por confirmar' : '$ ' + Number(price).toLocaleString('es-CO');
      return `<tr><td>${p.reference}</td><td>${p.name}</td><td>${p.category}</td><td><span class="badge">${p.brand || '—'}</span></td><td>${formatted}</td><td>${p.stock}</td></tr>`;
    }).join('');
    document.getElementById('live-body').innerHTML = rows;
  } catch (e) {
    document.getElementById('live-body').innerHTML = '<tr><td colspan="6">No fue posible cargar los datos en vivo.</td></tr>';
  }
})();

window.addEventListener('resize',draw);
