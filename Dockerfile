FROM wordpress:php8.3-apache
RUN apt-get update && apt-get install -y --no-install-recommends libpq-dev && docker-php-ext-install pdo_pgsql pgsql && rm -rf /var/lib/apt/lists/*
COPY wp-content/themes/daily-psalmist /usr/src/wordpress/wp-content/themes/daily-psalmist
COPY wp-content/plugins/daily-psalmist-core /usr/src/wordpress/wp-content/plugins/daily-psalmist-core
COPY wp-content/mu-plugins /usr/src/wordpress/wp-content/mu-plugins
