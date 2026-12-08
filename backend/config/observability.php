<?php

return [
    'alert_email' => env('OBSERVABILITY_ALERT_EMAIL', 'admin@orvex.example.com'),
    'error_rate' => (float) env('OBSERVABILITY_ERROR_RATE', 5),
    'retention_days' => (int) env('OBSERVABILITY_RETENTION_DAYS', 7),
    'backup_retention_days' => (int) env('BACKUP_RETENTION_DAYS', 7),
];
