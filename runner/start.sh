#!/usr/bin/env bash
# Starts the JavaLab runner on http://127.0.0.1:7071, building it first when needed.
# Needs JDK 21+ (brew install openjdk@21) and Maven (brew install maven).
# Extra arguments go to the runner: ./runner/start.sh --port 7072 --quiet
set -euo pipefail
cd "$(dirname "$0")"

JAR=target/javalab-runner.jar

if ! command -v java >/dev/null 2>&1; then
  echo "java not found. Install JDK 21: brew install openjdk@21 (then follow Homebrew's symlink note)" >&2
  exit 1
fi
spec=$(java -XshowSettings:properties -version 2>&1 | awk -F'= ' '/java.specification.version/ {print $2}')
if [ -z "$spec" ] || [ "${spec%%.*}" -lt 21 ]; then
  echo "The runner needs JDK 21 or newer; 'java' is version ${spec:-unknown}." >&2
  echo "Install it with: brew install openjdk@21 (or point JAVA_HOME/PATH at a JDK 21)" >&2
  exit 1
fi

if [ ! -f "$JAR" ] || [ -n "$(find src pom.xml -newer "$JAR" -print -quit 2>/dev/null)" ]; then
  if ! command -v mvn >/dev/null 2>&1; then
    echo "mvn not found. Install Maven: brew install maven" >&2
    exit 1
  fi
  echo "Building the runner (mvn package)..."
  mvn -q -DskipTests package
fi

exec java -jar "$JAR" "$@"
