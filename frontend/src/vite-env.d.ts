interface ImportMetaEnv {
    readonly MODE: string;
    readonly PROD: boolean;
    readonly DEV: boolean;
    readonly VITE_OBJECT_STORAGE_URL?: string;
    readonly VITE_N8N_CHAT_WEBHOOK_URL?: string;
}

interface ImportMeta {
    readonly env: ImportMetaEnv;
}
