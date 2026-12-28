FROM mcr.microsoft.com/dotnet/sdk:10.0.405 AS build
WORKDIR /src
COPY server.cs .
RUN dotnet publish server.cs -o /app

FROM mcr.microsoft.com/dotnet/aspnet:10.0.16 AS runtime

FROM docker.io/library/postgres:18.7-trixie
COPY --from=runtime /usr/share/dotnet /usr/share/dotnet
COPY --from=build /app /app
COPY build/init.sql /docker-entrypoint-initdb.d/
ENV POSTGRES_HOST_AUTH_METHOD=trust DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=1
# Tạo sẵn dữ liệu lúc build, để thời gian khởi động không gồm việc khởi tạo database
RUN PGDATA=/data timeout -s INT 25 docker-entrypoint.sh postgres || true
ENV PGDATA=/data
CMD ["sh", "-c", "docker-entrypoint.sh postgres & exec /usr/share/dotnet/dotnet /app/server.dll"]
