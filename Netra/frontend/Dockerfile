# Use an official Nginx image as the base image
FROM nginx:alpine


# Copy the build output to the Nginx HTML directory
COPY ./dist/ems /usr/share/nginx/html

# Copy custom Nginx configuration file
COPY ./nginx.conf /etc/nginx/conf.d/default.conf

# Expose port 80 to the outside world
EXPOSE 80