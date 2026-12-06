header('Content-Type: application/json; charset=utf-8');
echo json_encode([
    'ok'            => true,
    'order_id'      => $orderId,
    'status'        => 'completed',
    'order_updated' => $updated,
    'html_report'   => $htmlReportFile,
    'fields'        => $reportFields,
    'next_step'     => 'Convert HTML to PDF and send via WhatsApp'
], JSON_UNESCAPED_UNICODE);
