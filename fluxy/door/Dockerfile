# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

FROM golang:1.24 AS build
WORKDIR /src
COPY . .
RUN go test ./... && CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /door .

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /door /door
ENTRYPOINT ["/door"]
