<?php
/**
 * Plugin Name: Daily Psalmist Platform Configuration
 * Description: Production-safe settings for the Daily Psalmist deployment.
 */
if (!defined('ABSPATH')) { exit; }
if (!empty($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https') {
    $_SERVER['HTTPS'] = 'on';
}
if (!defined('DISALLOW_FILE_EDIT')) {
    define('DISALLOW_FILE_EDIT', true);
}
