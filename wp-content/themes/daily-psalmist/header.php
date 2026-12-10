<!doctype html>
<html <?php language_attributes(); ?>>
<head><meta charset="<?php bloginfo('charset'); ?>"><meta name="viewport" content="width=device-width, initial-scale=1"><?php wp_head(); ?></head>
<body <?php body_class(); ?>><?php wp_body_open(); ?>
<div class="topline"><div class="wrap"><span>INFORM · UNDERSTAND · ENGAGE</span><span><?php echo esc_html(wp_date('l, j F Y')); ?></span></div></div>
<header class="site-header"><div class="wrap header-inner">
<a class="brand" href="<?php echo esc_url(home_url('/')); ?>" aria-label="<?php esc_attr_e('The Daily Psalmist home','daily-psalmist'); ?>"><span class="brand-mark">DP</span><span><span class="brand-name">The Daily Psalmist</span><span class="brand-tagline">STORIES BEYOND HEADLINES</span></span></a>
<button class="menu-toggle" type="button" aria-expanded="false" aria-controls="primary-navigation"><?php esc_html_e('Menu','daily-psalmist'); ?></button>
<nav class="main-nav" id="primary-navigation" aria-label="<?php esc_attr_e('Primary navigation','daily-psalmist'); ?>"><?php wp_nav_menu(array('theme_location'=>'primary','container'=>false,'fallback_cb'=>'wp_page_menu')); ?></nav>
</div></header>
<?php if (is_front_page()) : ?><div class="breaking"><div class="wrap"><span class="breaking-label">THE DAILY BRIEF</span><span><?php esc_html_e('Independent perspective on the stories shaping Kenya, Africa and the world.','daily-psalmist'); ?></span></div></div><?php endif; ?>
