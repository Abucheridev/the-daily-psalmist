<?php
if (post_password_required()) { return; }
?>
<section id="comments" class="sidebar-box">
<?php if (have_comments()) : ?>
<h3><?php printf(esc_html(_n('%s response','%s responses',get_comments_number(),'daily-psalmist')),esc_html(number_format_i18n(get_comments_number()))); ?></h3>
<ol class="comment-list"><?php wp_list_comments(array('style'=>'ol','short_ping'=>true,'avatar_size'=>36)); ?></ol>
<?php the_comments_navigation(); ?>
<?php endif; ?>
<?php if (comments_open()) : comment_form(array('title_reply'=>__('Join the conversation','daily-psalmist'),'label_submit'=>__('Post comment','daily-psalmist'))); endif; ?>
</section>
