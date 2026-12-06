<?php
declare(strict_types=1);

/**
 * عدّل هذه المسارات لتطابق توزيع المجلدات الفعلي على استضافتك.
 * يُفضّل وضع القوالب والسجلات خارج المجلد العام أو داخل مجلدات محمية بـ .htaccess.
 */
$templatePath = __DIR__ . '/templates/report_template.html';
$ordersPath   = __DIR__ . '/storage/whatsapp_orders.json';
$lockPath     = __DIR__ . '/storage/whatsapp_orders.lock';
$outputDir    = __DIR__ . '/storage/reports';

if (!is_dir($outputDir)) {
    mkdir($outputDir, 0750, true);
}

$orderId = trim((string)($_POST['order_id'] ?? $_GET['order_id'] ?? ''));

if ($orderId === '') {
    http_response_code(400);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['ok' => false, 'error' => 'MISSING_ORDER_ID'], JSON_UNESCAPED_UNICODE);
    exit;
}

$reportFields = [
    'ORDER_ID'         => $orderId,
    'REPORT_DATE'      => date('Y-m-d H:i'),
    'SERVICE_TYPE'     => (string)($_POST['service_type'] ?? $_GET['service_type'] ?? 'full_pro'),
    'MODEL_NAME'       => (string)($_POST['model_name'] ?? $_GET['model_name'] ?? 'iPhone 15 Pro Max 256GB'),
    'IMEI'             => (string)($_POST['imei'] ?? $_GET['imei'] ?? ''),
    'SERIAL_NUMBER'  => (string)($_POST['serial_number'] ?? $_GET['serial_number'] ?? ''),
    'FMI_STATUS'       => (string)($_POST['fmi_status'] ?? $_GET['fmi_status'] ?? 'OFF'),
    'SIMLOCK_STATUS'   => (string)($_POST['simlock_status'] ?? $_GET['simlock_status'] ?? 'Unlocked'),
    'BLACKLIST_STATUS' => (string)($_POST['blacklist_status'] ?? $_GET['blacklist_status'] ?? 'Clean'),
    'COUNTRY'          => (string)($_POST['country'] ?? $_GET['country'] ?? 'France'),
    'SOLD_BY'          => (string)($_POST['sold_by'] ?? $_GET['sold_by'] ?? 'Apple Store Online'),
    'PURCHASE_DATE'    => (string)($_POST['purchase_date'] ?? $_GET['purchase_date'] ?? date('Y-m-d')),
    'REPAIRS_STATUS'   => (string)($_POST['repairs_status'] ?? $_GET['repairs_status'] ?? 'No Repairs Found'),
    'REPAIRS_DETAILS'  => (string)($_POST['repairs_details'] ?? $_GET['repairs_details'] ?? 'لا توجد إصلاحات مسجلة'),
    'WARRANTY_STATUS'  => (string)($_POST['warranty_status'] ?? $_GET['warranty_status'] ?? 'Apple Limited Warranty'),
    'WARRANTY_EXPIRY'  => (string)($_POST['warranty_expiry'] ?? $_GET['warranty_expiry'] ?? 'N/A'),
];

if (!is_file($templatePath)) {
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['ok' => false, 'error' => 'TEMPLATE_NOT_FOUND'], JSON_UNESCAPED_UNICODE);
    exit;
}

$html = (string)file_get_contents($templatePath);

foreach ($reportFields as $key => $value) {
    $safeValue = htmlspecialchars(trim($value), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $html = str_replace('{{' . $key . '}}', $safeValue, $html);
}

$safeOrderFile = preg_replace('/[^a-zA-Z0-9_-]/', '_', $orderId);
$htmlReportFile = $outputDir . '/report_' . $safeOrderFile . '.html';
file_put_contents($htmlReportFile, $html, LOCK_EX);

$isViewOnly = (($_GET['mode'] ?? $_POST['mode'] ?? '') === 'view');

if (!$isViewOnly) {
    $lockHandle = fopen($lockPath, 'c+');
    if ($lockHandle === false) {
        http_response_code(500);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['ok' => false, 'error' => 'LOCK_FAILED'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $updated = false;

    try {
        if (!flock($lockHandle, LOCK_EX)) {
            throw new RuntimeException('Could not acquire lock');
        }

        $rawOrders = is_file($ordersPath) ? (string)file_get_contents($ordersPath) : '[]';
        $orders = json_decode($rawOrders, true);

        if (!is_array($orders)) {
            $orders = [];
        }

        foreach ($orders as &$order) {
            if (isset($order['order_id']) && (string)$order['order_id'] === $orderId) {
                $order['status']       = 'completed';
                $order['completed_at'] = date('c');
                $order['report_file']  = basename($htmlReportFile);
                $updated = true;
                break;
            }
        }
        unset($order);

        $encoded = json_encode($orders, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
        if ($encoded === false) {
            throw new RuntimeException('JSON encode failed');
        }

        $tmpPath = $ordersPath . '.tmp';
        file_put_contents($tmpPath, $encoded, LOCK_EX);
        rename($tmpPath, $ordersPath);

        flock($lockHandle, LOCK_UN);
    } finally {
        fclose($lockHandle);
    }
} else {
    $updated = false;
}

header('Content-Type: application/json; charset=utf-8');
echo json_encode([
    'ok'            => true,
    'order_id'      => $orderId,
    'mode'          => $isViewOnly ? 'view' : 'generate',
    'status'        => $isViewOnly ? 'viewed' : 'completed',
    'order_updated' => $updated,
    'html_report'   => $htmlReportFile,
    'fields'        => $reportFields,
    'next_step'     => 'Convert HTML to PDF and send via WhatsApp'
], JSON_UNESCAPED_UNICODE);
