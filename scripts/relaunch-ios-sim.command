#!/bin/zsh
# Force-quits and relaunches Wellness Shift in the booted iPhone simulator.
xcrun simctl terminate booted afras.wellnessshiftrn.ios 2>/dev/null
sleep 1
xcrun simctl launch booted afras.wellnessshiftrn.ios
