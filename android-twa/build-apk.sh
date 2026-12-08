#!/bin/bash
set -e

echo "=========================================================="
echo "   ORVEX TWA BUILD SCRIPT (Bubblewrap & Android Gradle)   "
echo "=========================================================="

cd /workspace/android-twa

# 1. Generar la llave de firma android.keystore si no existe
KEYSTORE="android.keystore"
KEY_ALIAS="orvex"
KEY_PASS="orvex123"

if [ ! -f "$KEYSTORE" ]; then
    echo ">> Generando llave de firma $KEYSTORE..."
    keytool -genkeypair -v \
        -keystore "$KEYSTORE" \
        -alias "$KEY_ALIAS" \
        -keyalg RSA \
        -keysize 2048 \
        -validity 10000 \
        -storepass "$KEY_PASS" \
        -keypass "$KEY_PASS" \
        -dname "CN=Orvex, OU=Mobile, O=Orvex, L=Lima, ST=Lima, C=PE"
    echo ">> Llave de firma generada con éxito."
else
    echo ">> Llave de firma existente detectada: $KEYSTORE"
fi

# 2. Extraer SHA-256 fingerprint
echo ">> Extrayendo huella digital SHA-256..."
SHA256_RAW=$(keytool -list -v -keystore "$KEYSTORE" -alias "$KEY_ALIAS" -storepass "$KEY_PASS" | grep -i "SHA256:" | head -n 1 | awk '{print $2}')

if [ -z "$SHA256_RAW" ]; then
    echo "ERROR: No se pudo extraer la huella SHA-256 del keystore."
    exit 1
fi

echo ">> SHA-256 Cert Fingerprint: $SHA256_RAW"

# 3. Generar assetlinks.json en frontend/public/.well-known/ y backend/public/.well-known/
mkdir -p /workspace/frontend/public/.well-known
mkdir -p /workspace/backend/public/.well-known

cat <<EOF > /workspace/frontend/public/.well-known/assetlinks.json
[
  {
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {
      "namespace": "android_app",
      "package_name": "com.orvex.app",
      "sha256_cert_fingerprints": [
        "$SHA256_RAW"
      ]
    }
  }
]
EOF

cp /workspace/frontend/public/.well-known/assetlinks.json /workspace/backend/public/.well-known/assetlinks.json
echo ">> Archivo assetlinks.json creado exitosamente en public/.well-known/assetlinks.json"

# 4. Asegurar existencia de iconos locales para Bubblewrap
mkdir -p /workspace/android-twa/res
cp /workspace/frontend/public/icons/icon-512.png /workspace/android-twa/icon-512.png
cp /workspace/frontend/public/icons/icon-maskable-512.png /workspace/android-twa/icon-maskable-512.png

# 5. Generar o actualizar twa-manifest.json
echo ">> Configurando twa-manifest.json..."
cat <<EOF > /workspace/android-twa/twa-manifest.json
{
  "packageId": "com.orvex.app",
  "host": "orvex.proyectoscampus.top",
  "name": "Orvex",
  "launcherName": "Orvex",
  "display": "standalone",
  "themeColor": "#090b0f",
  "themeColorDark": "#090b0f",
  "navigationColor": "#090b0f",
  "navigationColorDark": "#090b0f",
  "navigationDividerColor": "#090b0f",
  "navigationDividerColorDark": "#090b0f",
  "backgroundColor": "#090b0f",
  "enableNotifications": true,
  "startUrl": "/",
  "iconUrl": "https://orvex.proyectoscampus.top/icons/icon-512.png",
  "maskableIconUrl": "https://orvex.proyectoscampus.top/icons/icon-maskable-512.png",
  "appVersionName": "1.0.0",
  "appVersionCode": 1,
  "signingKey": {
    "path": "./android.keystore",
    "alias": "$KEY_ALIAS"
  },
  "splashScreenFadeOutDuration": 300,
  "generatorApp": "bubblewrap-cli",
  "webManifestUrl": "https://orvex.proyectoscampus.top/manifest.json",
  "fallbackType": "customtabs",
  "features": {},
  "alphaDependencies": {
    "enabled": false
  },
  "enableSiteSettingsShortcut": true,
  "isChromeOSOnly": false,
  "isMetaQuest": false,
  "fullScopeUrl": "https://orvex.proyectoscampus.top/",
  "minSdkVersion": 21,
  "orientation": "portrait-primary"
}
EOF

# 6. Generar el proyecto Android y compilar con Bubblewrap
echo ">> Inicializando / actualizando proyecto TWA con Bubblewrap..."
# Pasamos las credenciales del keystore a bubblewrap build
export BUBBLEWRAP_KEYSTORE_PASSWORD="$KEY_PASS"
export BUBBLEWRAP_KEY_PASSWORD="$KEY_PASS"

# Ejecutar bubblewrap build
echo ">> Ejecutando compilación del APK con Bubblewrap..."
bubblewrap build --skipPwaValidation --keyStorePath="./android.keystore" --keyStorePassword="$KEY_PASS" --keyPassword="$KEY_PASS"

echo "=========================================================="
echo ">> ¡COMPILACIÓN FINALIZADA CON ÉXITO!"
echo "=========================================================="
ls -lh /workspace/android-twa/*.apk
