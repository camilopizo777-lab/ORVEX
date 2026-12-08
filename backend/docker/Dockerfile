FROM php:8.4-apache

RUN apt-get update && apt-get install -y --no-install-recommends \
    git \
    libfreetype6-dev \
    libjpeg62-turbo-dev \
    libonig-dev \
    libpng-dev \
    libpq-dev \
    libsqlite3-dev \
    libxml2-dev \
    libzip-dev \
    unzip \
    zip \
    && docker-php-ext-configure gd --with-freetype --with-jpeg \
    && docker-php-ext-install -j"$(nproc)" bcmath exif gd mbstring pdo_pgsql pdo_sqlite zip \
    && rm -rf /var/lib/apt/lists/*

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www
COPY . .
COPY storage/app/public/products/catalog/ /var/www/orvex-catalog-seed/
COPY docker/entrypoint.sh /usr/local/bin/orvex-entrypoint
COPY docker/php.ini /usr/local/etc/php/conf.d/99-orvex.ini

RUN mkdir -p bootstrap/cache storage/framework/cache storage/framework/sessions storage/framework/views \
    && composer install --no-dev --no-interaction --prefer-dist --optimize-autoloader \
    && a2enmod rewrite \
    && printf 'ServerLimit 128\nStartServers 16\nMinSpareServers 16\nMaxSpareServers 32\nMaxRequestWorkers 128\nMaxConnectionsPerChild 2000\nKeepAlive On\nKeepAliveTimeout 5\n' > /etc/apache2/mods-available/mpm_prefork.conf \
    && sed -ri 's!/var/www/html!/var/www/public!g' /etc/apache2/sites-available/000-default.conf \
    && printf '<Directory /var/www/public>\n    AllowOverride All\n    Require all granted\n</Directory>\n' > /etc/apache2/conf-available/orvex.conf \
    && a2enconf orvex \
    && chmod +x /usr/local/bin/orvex-entrypoint

EXPOSE 80
ENTRYPOINT ["/usr/local/bin/orvex-entrypoint"]
