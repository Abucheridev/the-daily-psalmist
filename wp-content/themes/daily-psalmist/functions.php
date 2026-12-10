<?php
if (!defined('ABSPATH')) { exit; }
function dps_theme_setup() {
    load_theme_textdomain('daily-psalmist', get_template_directory() . '/languages');
    add_theme_support('title-tag'); add_theme_support('post-thumbnails'); add_theme_support('responsive-embeds');
    add_theme_support('html5', array('search-form','comment-form','comment-list','gallery','caption','style','script'));
    add_theme_support('custom-logo', array('height'=>80,'width'=>260,'flex-height'=>true,'flex-width'=>true));
    register_nav_menus(array('primary'=>__('Primary navigation','daily-psalmist')));
    add_image_size('dps-featured',1200,760,true); add_image_size('dps-card',720,450,true);
}
add_action('after_setup_theme','dps_theme_setup');
function dps_enqueue_assets() {
    wp_enqueue_style('daily-psalmist-style',get_stylesheet_uri(),array(),'1.0.0');
    wp_enqueue_script('daily-psalmist-navigation',get_template_directory_uri().'/assets/navigation.js',array(),'1.0.0',true);
}
add_action('wp_enqueue_scripts','dps_enqueue_assets');
add_filter('excerpt_length',function(){return 24;},999);
add_filter('excerpt_more',function(){return '…';});
function dps_category_label() {
    $categories=get_the_category();
    if (!empty($categories)) echo '<a class="category-label" href="'.esc_url(get_category_link($categories[0]->term_id)).'">'.esc_html($categories[0]->name).'</a>';
}
function dps_post_meta() { echo '<div class="meta">'.esc_html(get_the_date()).' · '.esc_html(get_the_author()).'</div>'; }
