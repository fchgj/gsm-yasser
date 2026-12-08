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

function sendJsonResponse(int $statusCode, array $payload): void
{
    http_response_code($statusCode);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function cleanFieldValue(mixed $raw, string $fallback = '', int $maxLen = 200): string
{
    if (!is_scalar($raw)) {
        return $fallback;
    }
    $str = (string)$raw;
    $str = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $str) ?? $str;
    $str = trim($str);
    if ($str === '') {
        return $fallback;
    }
    if (function_exists('mb_substr')) {
        return mb_substr($str, 0, $maxLen, 'UTF-8');
    }
    return substr($str, 0, $maxLen);
}

if (!is_dir($outputDir) && !mkdir($outputDir, 0750, true) && !is_dir($outputDir)) {
    sendJsonResponse(500, ['ok' => false, 'error' => 'OUTPUT_DIR_UNAVAILABLE']);
}

$rawOrderId = cleanFieldValue($_POST['order_id'] ?? $_GET['order_id'] ?? '', '', 64);

if ($rawOrderId === '' || !preg_match('/^[A-Za-z0-9_-]{1,64}$/', $rawOrderId)) {
    sendJsonResponse(400, ['ok' => false, 'error' => 'INVALID_ORDER_ID']);
}

$orderId = $rawOrderId;

$reportFields = [
    'ORDER_ID'         => $orderId,
    'REPORT_DATE'      => date('Y-m-d H:i'),
    'SERVICE_TYPE'     => cleanFieldValue($_POST['service_type'] ?? $_GET['service_type'] ?? '', 'full_pro', 60),
    'MODEL_NAME'       => cleanFieldValue($_POST['model_name'] ?? $_GET['model_name'] ?? '', 'iPhone 15 Pro Max 256GB', 120),
    'IMEI'             => preg_replace('/\D+/', '', cleanFieldValue($_POST['imei'] ?? $_GET['imei'] ?? '', '', 20)) ?? '',
    'SERIAL_NUMBER'  => cleanFieldValue($_POST['serial_number'] ?? $_GET['serial_number'] ?? '', '', 40),
    'FMI_STATUS'       => cleanFieldValue($_POST['fmi_status'] ?? $_GET['fmi_status'] ?? '', 'OFF', 40),
    'SIMLOCK_STATUS'   => cleanFieldValue($_POST['simlock_status'] ?? $_GET['simlock_status'] ?? '', 'Unlocked', 40),
    'BLACKLIST_STATUS' => cleanFieldValue($_POST['blacklist_status'] ?? $_GET['blacklist_status'] ?? '', 'Clean', 40),
    'COUNTRY'          => cleanFieldValue($_POST['country'] ?? $_GET['country'] ?? '', 'France', 80),
    'SOLD_BY'          => cleanFieldValue($_POST['sold_by'] ?? $_GET['sold_by'] ?? '', 'Apple Store Online', 120),
    'PURCHASE_DATE'    => cleanFieldValue($_POST['purchase_date'] ?? $_GET['purchase_date'] ?? '', date('Y-m-d'), 30),
    'REPAIRS_STATUS'   => cleanFieldValue($_POST['repairs_status'] ?? $_GET['repairs_status'] ?? '', 'No Repairs Found', 80),
    'REPAIRS_DETAILS'  => cleanFieldValue($_POST['repairs_details'] ?? $_GET['repairs_details'] ?? '', 'لا توجد إصلاحات مسجلة', 300),
    'WARRANTY_STATUS'  => cleanFieldValue($_POST['warranty_status'] ?? $_GET['warranty_status'] ?? '', 'Apple Limited Warranty', 100),
    'WARRANTY_EXPIRY'  => cleanFieldValue($_POST['warranty_expiry'] ?? $_GET['warranty_expiry'] ?? '', 'N/A', 40),
];

if (!is_file($templatePath) || !is_readable($templatePath)) {
    sendJsonResponse(500, ['ok' => false, 'error' => 'TEMPLATE_NOT_FOUND']);
}

$html = file_get_contents($templatePath);
if ($html === false) {
    sendJsonResponse(500, ['ok' => false, 'error' => 'TEMPLATE_READ_FAILED']);
}

foreach ($reportFields as $key => $value) {
    $safeValue = htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $html = str_replace('{{' . $key . '}}', $safeValue, $html);
}

$reportFileName = 'report_' . $orderId . '.html';
$htmlReportFile = $outputDir . '/' . $reportFileName;

if (file_put_contents($htmlReportFile, $html, LOCK_EX) === false) {
    sendJsonResponse(500, ['ok' => false, 'error' => 'REPORT_WRITE_FAILED']);
}

$mode = cleanFieldValue($_GET['mode'] ?? $_POST['mode'] ?? '', 'generate', 20);
$isViewOnly = ($mode === 'view');
$updated = false;

if (!$isViewOnly) {
    $storageDir = dirname($ordersPath);
    if (!is_dir($storageDir) && !mkdir($storageDir, 0750, true) && !is_dir($storageDir)) {
        sendJsonResponse(500, ['ok' => false, 'error' => 'STORAGE_DIR_UNAVAILABLE']);
    }

    $lockHandle = fopen($lockPath, 'c+');
    if ($lockHandle === false) {
        sendJsonResponse(500, ['ok' => false, 'error' => 'LOCK_FAILED']);
    }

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
                $order['report_file']  = $reportFileName;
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
        if (file_put_contents($tmpPath, $encoded, LOCK_EX) === false || !rename($tmpPath, $ordersPath)) {
            throw new RuntimeException('Orders atomic write failed');
        }

        flock($lockHandle, LOCK_UN);
    } catch (Throwable $e) {
        @flock($lockHandle, LOCK_UN);
        fclose($lockHandle);
        sendJsonResponse(500, ['ok' => false, 'error' => 'ORDERS_UPDATE_FAILED']);
    }

    fclose($lockHandle);
}

sendJsonResponse(200, [
    'ok'            => true,
    'order_id'      => $orderId,
    'mode'          => $isViewOnly ? 'view' : 'generate',
    'status'        => $isViewOnly ? 'viewed' : 'completed',
    'order_updated' => $updated,
    'report_file'   => $reportFileName,
    'fields'        => $reportFields,
    'next_step'     => 'Convert HTML to PDF and send via WhatsApp'
]);
