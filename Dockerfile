FROM node:22 AS client-build
WORKDIR /client
COPY client/package.json client/package-lock.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

FROM node:22 AS blob-build
WORKDIR /blob-helper
COPY hosting/vercel-blob/package.json hosting/vercel-blob/package-lock.json ./
RUN npm ci --omit=dev
COPY hosting/vercel-blob/storage.mjs ./

FROM mcr.microsoft.com/dotnet/sdk:11.0 AS server-build
WORKDIR /src
COPY server/CivicConnect.Api.csproj ./
RUN dotnet restore CivicConnect.Api.csproj
COPY server/ ./
RUN dotnet publish CivicConnect.Api.csproj -c Release -o /publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:11.0
WORKDIR /app
COPY --from=server-build /publish/ ./
COPY --from=client-build /client/dist/ ./wwwroot/
COPY --from=client-build /usr/local/bin/node /usr/local/bin/node
COPY --from=blob-build /blob-helper/ ./blob-helper/
ENV ASPNETCORE_HTTP_PORTS=80
ENV Storage__Provider=VercelBlob
EXPOSE 80
ENTRYPOINT ["dotnet", "CivicConnect.Api.dll"]
