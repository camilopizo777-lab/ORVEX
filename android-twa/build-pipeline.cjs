const fs = require('fs');
const path = require('path');
const http = require('http');
const { execSync } = require('child_process');
const crypto = require('crypto');
const { TwaGenerator, TwaManifest, ConsoleLog } = require('@bubblewrap/core');

async function main() {
    console.log('====================================================');
    console.log('       INICIANDO PIPELINE TWA / ANDROID APK         ');
    console.log('====================================================');

    const workspaceDir = '/workspace';
    const twaDir = path.join(workspaceDir, 'android-twa');
    const publicDir = path.join(workspaceDir, 'frontend', 'public');
    const keystorePath = path.join(twaDir, 'android.keystore');
    const keyAlias = 'orvex';
    const keyPass = 'orvex123';
    const port = 8088;

    // 1. Iniciar servidor HTTP local para servir el manifest y los iconos a TwaGenerator
    console.log(`>> [Paso 1/7] Iniciando servidor estático local en http://127.0.0.1:${port}...`);
    const server = http.createServer((req, res) => {
        let filePath = path.join(publicDir, req.url === '/' ? 'manifest.json' : req.url);
        if (req.url === '/manifest.json') {
            res.writeHead(200, { 'Content-Type': 'application/manifest+json' });
            res.end(fs.readFileSync(path.join(publicDir, 'manifest.json')));
            return;
        }
        if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
            const ext = path.extname(filePath).toLowerCase();
            const mimeTypes = {
                '.png': 'image/png',
                '.svg': 'image/svg+xml',
                '.json': 'application/json'
            };
            res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });
            res.end(fs.readFileSync(filePath));
        } else {
            res.writeHead(404);
            res.end('Not found');
        }
    });

    await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve));
    console.log('>> Servidor local listo.');

    // 2. Generar o verificar llave de firma android.keystore
    console.log('>> [Paso 2/7] Gestionando llave criptográfica android.keystore...');
    if (!fs.existsSync(keystorePath)) {
        console.log('>> Generando nueva llave RSA de 2048 bits con keytool...');
        execSync(
            `keytool -genkeypair -v -keystore "${keystorePath}" -alias "${keyAlias}" ` +
            `-keyalg RSA -keysize 2048 -validity 10000 ` +
            `-storepass "${keyPass}" -keypass "${keyPass}" ` +
            `-dname "CN=Orvex, OU=Mobile, O=Orvex, L=Lima, ST=Lima, C=PE"`,
            { stdio: 'inherit' }
        );
    } else {
        console.log('>> Llave de firma existente detectada.');
    }

    // 3. Extraer huella digital SHA-256
    console.log('>> [Paso 3/7] Extrayendo huella digital SHA-256...');
    const certOutput = execSync(
        `keytool -list -v -keystore "${keystorePath}" -alias "${keyAlias}" -storepass "${keyPass}"`
    ).toString();

    const shaMatch = certOutput.match(/SHA256:\s*([A-Fa-f0-9:]+)/);
    if (!shaMatch) {
        throw new Error('No se pudo extraer la huella SHA-256 del keystore');
    }
    const sha256Fingerprint = shaMatch[1].trim();
    console.log(`>> SHA-256 Fingerprint: ${sha256Fingerprint}`);

    // 4. Crear public/.well-known/assetlinks.json
    console.log('>> [Paso 4/7] Generando Digital Asset Links (.well-known/assetlinks.json)...');
    const assetLinks = [
        {
            relation: ['delegate_permission/common.handle_all_urls'],
            target: {
                namespace: 'android_app',
                package_name: 'com.orvex.app',
                sha256_cert_fingerprints: [sha256Fingerprint]
            }
        }
    ];

    const frontendWellKnown = path.join(publicDir, '.well-known');
    const backendWellKnown = path.join(workspaceDir, 'backend', 'public', '.well-known');
    fs.mkdirSync(frontendWellKnown, { recursive: true });
    fs.mkdirSync(backendWellKnown, { recursive: true });

    const assetLinksContent = JSON.stringify(assetLinks, null, 2);
    fs.writeFileSync(path.join(frontendWellKnown, 'assetlinks.json'), assetLinksContent);
    fs.writeFileSync(path.join(backendWellKnown, 'assetlinks.json'), assetLinksContent);
    console.log('>> assetlinks.json escrito en frontend y backend.');

    // 5. Configurar y generar proyecto TWA
    console.log('>> [Paso 5/7] Configurando y generando proyecto Android con TwaGenerator...');
    const manifestJson = JSON.parse(fs.readFileSync(path.join(publicDir, 'manifest.json'), 'utf8'));

    const twaManifestData = {
        packageId: 'com.orvex.app',
        host: 'orvex.proyectoscampus.top',
        name: 'Orvex',
        launcherName: 'Orvex',
        display: 'standalone',
        themeColor: '#090b0f',
        themeColorDark: '#090b0f',
        navigationColor: '#090b0f',
        navigationColorDark: '#090b0f',
        navigationDividerColor: '#090b0f',
        navigationDividerColorDark: '#090b0f',
        backgroundColor: '#090b0f',
        enableNotifications: true,
        startUrl: '/',
        iconUrl: `http://127.0.0.1:${port}/icons/icon-512.png`,
        maskableIconUrl: `http://127.0.0.1:${port}/icons/icon-maskable-512.png`,
        appVersionName: '1.0.0',
        appVersionCode: 1,
        signingKey: {
            path: './android.keystore',
            alias: keyAlias
        },
        splashScreenFadeOutDuration: 300,
        generatorApp: 'bubblewrap-cli',
        webManifestUrl: `http://127.0.0.1:${port}/manifest.json`,
        fallbackType: 'customtabs',
        features: {},
        alphaDependencies: { enabled: false },
        enableSiteSettingsShortcut: true,
        isChromeOSOnly: false,
        isMetaQuest: false,
        fullScopeUrl: 'https://orvex.proyectoscampus.top/',
        minSdkVersion: 24,
        orientation: 'portrait-primary'
    };

    const twaManifest = new TwaManifest(twaManifestData);
    const twaGenerator = new TwaGenerator();
    const logger = new ConsoleLog('bubblewrap');

    process.chdir(twaDir);
    await twaGenerator.createTwaProject(twaDir, twaManifest, logger);

    // Ajustar URLs de producción en el twa-manifest.json final
    twaManifest.webManifestUrl = 'https://orvex.proyectoscampus.top/manifest.json';
    twaManifest.iconUrl = 'https://orvex.proyectoscampus.top/icons/icon-512.png';
    twaManifest.maskableIconUrl = 'https://orvex.proyectoscampus.top/icons/icon-maskable-512.png';
    await twaManifest.saveToFile(path.join(twaDir, 'twa-manifest.json'));

    // Asegurar minSdkVersion 24 y URL de manifest en app/build.gradle
    const gradleAppPath = path.join(twaDir, 'app', 'build.gradle');
    let gradleContent = fs.readFileSync(gradleAppPath, 'utf8');
    gradleContent = gradleContent.replace(/minSdkVersion\s+\d+/, 'minSdkVersion 24');
    gradleContent = gradleContent.replace(/http:\/\/127\.0\.0\.1:\d+\/manifest\.json/, 'https://orvex.proyectoscampus.top/manifest.json');
    fs.writeFileSync(gradleAppPath, gradleContent);

    const checksum = crypto.createHash('sha1').update(fs.readFileSync(path.join(twaDir, 'twa-manifest.json'))).digest('hex');
    fs.writeFileSync(path.join(twaDir, 'manifest-checksum.txt'), checksum);

    server.close();
    console.log('>> Proyecto TWA generado exitosamente.');

    // 6. Compilación de Gradle
    console.log('>> [Paso 6/7] Compilando binario Release con Gradle Wrapper...');
    fs.chmodSync(path.join(twaDir, 'gradlew'), '755');
    execSync('./gradlew clean assembleRelease --no-daemon --project-cache-dir /tmp/gradle-cache', { stdio: 'inherit', cwd: twaDir });

    // 7. Zipalign y Apksigner
    console.log('>> [Paso 7/7] Alineando y firmando APK con Android SDK Build-Tools...');
    const unsignedApk = path.join(twaDir, 'app', 'build', 'outputs', 'apk', 'release', 'app-release-unsigned.apk');
    const alignedApk = path.join(twaDir, 'app-release-aligned.apk');
    const signedApk = path.join(twaDir, 'app-release-signed.apk');

    if (fs.existsSync(alignedApk)) fs.unlinkSync(alignedApk);
    if (fs.existsSync(signedApk)) fs.unlinkSync(signedApk);

    execSync(`zipalign -v -p 4 "${unsignedApk}" "${alignedApk}"`, { stdio: 'inherit' });
    execSync(
        `apksigner sign --ks "${keystorePath}" --ks-pass pass:${keyPass} ` +
        `--key-pass pass:${keyPass} --ks-key-alias ${keyAlias} ` +
        `--out "${signedApk}" "${alignedApk}"`,
        { stdio: 'inherit' }
    );

    console.log('>> Verificando integridad criptográfica del APK firmado...');
    execSync(`apksigner verify -v "${signedApk}"`, { stdio: 'inherit' });

    console.log('====================================================');
    console.log('      ¡APK GENERADO Y FIRMADO EXITOSAMENTE!         ');
    console.log('====================================================');
    const stats = fs.statSync(signedApk);
    console.log(`Ruta final: ${signedApk}`);
    console.log(`Tamaño: ${(stats.size / (1024 * 1024)).toFixed(2)} MB (${stats.size} bytes)`);
}

main().catch((err) => {
    console.error('ERROR EN EL PIPELINE:', err);
    process.exit(1);
});
