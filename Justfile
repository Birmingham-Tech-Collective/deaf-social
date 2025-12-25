set shell := ["powershell.exe", "-NoProfile", "-Command"]

default:
  @just --list

db-up:
  docker compose up -d postgres

db-down:
  docker compose down
