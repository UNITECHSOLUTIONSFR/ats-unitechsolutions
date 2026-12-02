#!/usr/bin/env bash
# q.sh "<sql>" : exécute une requête SQL sur la base de production (API de gestion Supabase ; l'accès est fourni par le réseau de l'environnement cloud, aucun secret ici).
curl -sS -X POST "https://api.supabase.com/v1/projects/vobarkpycakqoivzlvck/database/query" -H "Content-Type: application/json" -d "$(jq -n --arg q "$1" '{query:$q}')"
