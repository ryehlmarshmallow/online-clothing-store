# syntax=docker/dockerfile:1

FROM eclipse-temurin:25-jdk-alpine AS build

RUN apk add --no-cache curl unzip
WORKDIR /workspace

COPY .mvn .mvn
COPY mvnw pom.xml lombok.config ./
RUN ./mvnw -B -q -DskipTests dependency:go-offline || true

COPY src src
RUN ./mvnw -B -q -DskipTests package

FROM eclipse-temurin:25-jre-alpine AS runtime

RUN apk add --no-cache curl fontconfig ttf-dejavu \
    && addgroup -S app \
    && adduser -S app -G app

WORKDIR /app
COPY --from=build /workspace/target/*.jar /app/app.jar
RUN chown -R app:app /app
USER app

ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -Djava.awt.headless=true"
EXPOSE 8080

HEALTHCHECK --interval=15s --timeout=5s --start-period=45s --retries=10 \
  CMD curl -fsS http://localhost:8080/api/v1/products >/dev/null || exit 1

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
