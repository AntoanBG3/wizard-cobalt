#!/bin/sh
# Runs the tests of every service at once, each in its own process, and prints them one after another.
# A service's log is only a few lines, and most of its time is spent waiting for the network.
set -u

cd "$(dirname "$0")/.."
logs=$(mktemp -d)
trap 'rm -rf "$logs"' EXIT

# fails if a service has no tests
services=$(node api/src/util/test get-services) || exit 1
services=$(echo "$services" | tr -d '[]"' | tr ',' ' ')
[ -n "$services" ] || { echo "::error::no services to test"; exit 1; }

for service in $services; do
    (
        start=$(date +%s)
        node api/src/util/test run-tests-for "$service" > "$logs/$service.log" 2>&1
        echo "$? $(($(date +%s) - start))" > "$logs/$service.status"
    ) &
done
wait

failed=""
for service in $services; do
    # a missing status counts as a failure
    status=1 seconds="?"
    [ ! -s "$logs/$service.status" ] || read -r status seconds < "$logs/$service.status"
    result=ok
    if [ "$status" -ne 0 ]; then
        result=FAILED
        failed="$failed $service"
    fi
    echo "::group::$service: $result (${seconds}s)"
    cat "$logs/$service.log"
    echo "::endgroup::"
done

if [ -n "$failed" ]; then
    echo "::error title=service tests failed::$failed"
    exit 1
fi
