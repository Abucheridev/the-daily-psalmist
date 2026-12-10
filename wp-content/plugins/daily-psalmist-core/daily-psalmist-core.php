<?php
/**
 * Plugin Name: Daily Psalmist Core
 * Description: Editorial roles, video reports and reader comment reporting.
 * Version: 1.0.0
 * Requires at least: 6.4
 * Requires PHP: 8.1
 * Text Domain: daily-psalmist-core
 */
if (!defined('ABSPATH')) { exit; }

function dps_core_activate() {
    add_role('journalist', __('Journalist','daily-psalmist-core'), array(
        'read'=>true, 'upload_files'=>true, 'edit_posts'=>true, 'edit_published_posts'=>true,
        'publish_posts'=>true, 'delete_posts'=>true, 'delete_published_posts'=>true
    ));
    // Product decision: readers sign in to comment, but comments publish immediately.
    update_option('comment_registration', 1);
    update_option('comment_moderation', 0);
    dps_register_video_reports();
    flush_rewrite_rules();
}
register_activation_hook(__FILE__, 'dps_core_activate');

function dps_register_video_reports() {
    register_post_type('dps_video', array(
        'labels'=>array('name'=>__('Video Reports','daily-psalmist-core'),'singular_name'=>__('Video Report','daily-psalmist-core'),'add_new_item'=>__('Add Video Report','daily-psalmist-core')),
        'public'=>true, 'has_archive'=>true, 'show_in_rest'=>true, 'menu_icon'=>'dashicons-video-alt3',
        'supports'=>array('title','editor','excerpt','thumbnail','author'),
        'rewrite'=>array('slug'=>'video')
    ));
}
add_action('init','dps_register_video_reports');

function dps_register_comment_report_route() {
    register_rest_route('dps/v1','/comments/(?P<id>\d+)/report',array(
        'methods'=>'POST',
        'permission_callback'=>function() { return is_user_logged_in(); },
        'callback'=>'dps_report_comment',
        'args'=>array('reason'=>array('required'=>true,'sanitize_callback'=>'sanitize_text_field'))
    ));
}
add_action('rest_api_init','dps_register_comment_report_route');

function dps_report_comment(WP_REST_Request $request) {
    $comment_id=absint($request['id']);
    $comment=get_comment($comment_id);
    if (!$comment || $comment->comment_approved !== '1') {
        return new WP_Error('dps_comment_not_found',__('Comment not found.','daily-psalmist-core'),array('status'=>404));
    }
    $user_id=get_current_user_id();
    $reports=get_comment_meta($comment_id,'_dps_reported_by',true);
    if (!is_array($reports)) { $reports=array(); }
    if (in_array($user_id,array_map('intval',array_column($reports,'user_id')),true)) {
        return new WP_Error('dps_already_reported',__('You have already reported this comment.','daily-psalmist-core'),array('status'=>409));
    }
    $reports[]=array('user_id'=>$user_id,'reason'=>sanitize_text_field($request['reason']),'created_at'=>current_time('mysql'));
    update_comment_meta($comment_id,'_dps_reported_by',$reports);
    return rest_ensure_response(array('success'=>true,'message'=>__('Thank you. Your report has been sent to the moderation team.','daily-psalmist-core')));
}

function dps_comment_reports_menu() {
    add_management_page(__('Comment reports','daily-psalmist-core'),__('Comment reports','daily-psalmist-core'),'moderate_comments','dps-comment-reports','dps_render_comment_reports');
}
add_action('admin_menu','dps_comment_reports_menu');

function dps_render_comment_reports() {
    if (!current_user_can('moderate_comments')) { return; }
    $comments=get_comments(array('status'=>'approve','meta_key'=>'_dps_reported_by','number'=>100,'orderby'=>'comment_date_gmt','order'=>'DESC'));
    echo '<div class="wrap"><h1>'.esc_html__('Reader comment reports','daily-psalmist-core').'</h1>';
    if (!$comments) { echo '<p>'.esc_html__('There are no reported comments.','daily-psalmist-core').'</p></div>'; return; }
    echo '<table class="widefat striped"><thead><tr><th>Comment</th><th>Article</th><th>Reports</th><th>Action</th></tr></thead><tbody>';
    foreach ($comments as $comment) {
        $reports=get_comment_meta($comment->comment_ID,'_dps_reported_by',true);
        echo '<tr><td>'.esc_html(wp_trim_words($comment->comment_content,24)).'</td><td>'.esc_html(get_the_title($comment->comment_post_ID)).'</td><td>'.esc_html(is_array($reports)?count($reports):0).'</td><td><a href="'.esc_url(get_edit_comment_link($comment->comment_ID)).'">'.esc_html__('Review comment','daily-psalmist-core').'</a></td></tr>';
    }
    echo '</tbody></table></div>';
}
