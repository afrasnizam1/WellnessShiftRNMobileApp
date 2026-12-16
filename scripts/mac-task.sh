cd builds/film
swiftc -O body.swift -o body 2>&1 | grep error: | head -20
./body video onboarding-film-hq.mp4 2>&1 | tail -2
cp onboarding-film-hq.mp4 ../../src/assets/video/onboarding-film.mp4 && echo COPIED
