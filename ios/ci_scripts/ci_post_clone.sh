#!/bin/sh
# Xcode Cloud hook (only used if you set up Xcode Cloud from a Mac later).
# Generates Embedded.xcodeproj from project.yml after the repo is cloned.
set -e
brew install xcodegen
cd "$CI_PRIMARY_REPOSITORY_PATH/ios"
xcodegen generate
