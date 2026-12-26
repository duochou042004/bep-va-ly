# Image của API. Chạy cần biến ConnectionStrings__Default, nghe cổng 8080.
FROM mcr.microsoft.com/dotnet/sdk:10.0.405 AS build
WORKDIR /repo
COPY global.json Directory.Build.props .editorconfig ./
COPY src/BepVaLy.Api/ src/BepVaLy.Api/
RUN dotnet restore src/BepVaLy.Api --locked-mode \
 && dotnet publish src/BepVaLy.Api --no-restore -o /app

FROM mcr.microsoft.com/dotnet/aspnet:10.0.16
WORKDIR /app
COPY --from=build /app .
USER $APP_UID
ENTRYPOINT ["dotnet", "BepVaLy.Api.dll"]
