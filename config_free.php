<?php
// إعدادات الفحص المجاني لمنصة gsm-Yasser

return [
    // رقم واتساب بالصيغة الدولية بدون + أو أصفار بادئة
    'whatsapp_number' => '213657241710',

    // تفعيل استدعاء API الخارجي (اجعلها false للتجربة المحلية قبل ربط المزود)
    'api_enabled'     => false,
    'api_url'         => 'https://api.example.com/basic-lookup',
    'api_key'         => getenv('GSM_API_KEY') ?: 'YOUR_API_KEY',
    'api_timeout'     => 12,

    // حماية عدد الطلبات لكل عنوان IP
    'rate_limit' => [
        'window_seconds' => 600, // 10 دقائق
        'max_requests'   => 10,  // أقصى عدد طلبات خلال المدة
        'temp_dir'       => rtrim(sys_get_temp_dir(), '/\\') . '/gsm_yasser_rate',
    ],

    // تخزين المعلومات الأساسية محلياً لتفادي استدعاء API المتكرر
    'storage' => [
        'dir'  => __DIR__ . '/storage',
        'file' => __DIR__ . '/storage/basic_imeis.json',
    ],

    // بيانات تجريبية عند تعطيل API مؤقتاً أثناء الاختبار
    'mock_data' => [
        'brand'   => 'Sample Brand',
        'model'   => 'Sample Model',
        'summary' => 'Basic hardware summary',
    ],
];
