# 인앱 검증

같은 웹 변경과 데이터로 브라우저, Android 에뮬레이터, iOS 시뮬레이터를 비교한다. 가상 기기에서는 보틀노트 Flutter 앱 안에서 조작한다. 모바일 화면 크기를 흉내 낸 브라우저나 가상 기기의 Chrome·Safari로 대체하지 않는다.

## 변경한 웹 연결

1. 프론트엔드 작업 폴더에서 `pnpm dev`로 변경한 화면을 3000번 포트에 띄운다. 이미 실행 중이면 해당 작업 폴더의 서버인지 확인한다.
2. `bottle-note-app`의 `AGENTS.md`를 읽는다. 이미 켜진 가상 기기는 재사용한다. Android는 `fvm flutter emulators`에서 고른 뒤 `fvm flutter emulators --launch <id>`로 시작한다. iOS는 `xcrun simctl list devices available`에서 고른 뒤 `xcrun simctl boot <udid>`로 시작한다.
3. `fvm flutter devices`에서 실행 중인 기기 ID를 확인한다. 앱 폴더에서 기기별로 `./scripts/run.sh run dev --dart-define=USE_LOCAL_WEBVIEW=true -d <device-id>`를 실행한다.
4. Android는 `10.0.2.2:3000`, iOS는 `localhost:3000`에 연결된다. 서버 요청과 화면의 변경점을 대조한다. 복원된 이전 주소나 개발 서버가 열리면 연결부터 바로잡는다.
5. 로그인은 앱의 인증 절차를 따른다. 계정 입력이 필요하면 해당 단계만 사용자에게 요청하고 다른 검증은 계속한다. 기존 앱과 로그인 데이터를 지우지 않는다.

기기를 찾지 못하면 현재 셸에서만 경로를 지정한다. Android SDK는 앱의 `android/local.properties`에 있는 `sdk.dir`을 `ANDROID_HOME`으로 쓰고 그 아래 `platform-tools`와 `emulator`를 PATH에 추가한다. Xcode가 기본 위치에 있고 `simctl`이 없으면 `export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer`를 실행한다.

## 고정 영역이 있는 화면

- 대비가 큰 글자와 사진이 고정 영역 뒤로 지나가도록 목록을 채운다. 상단 헤더, 탭, 하단 버튼과 시스템 바 사이의 여백까지 화면 전체를 녹화한다.
- 손가락으로 천천히 끌고, 빠르게 튕기고, 반대로 올린다. 고정이 시작되거나 풀리는 지점과 목록 양 끝을 지난다. 관성 스크롤 도중과 멈춘 직후를 영상에서 비교한다.
- 불투명해야 할 영역에 뒤쪽 글자나 이미지가 한순간이라도 비치거나 틈이 생기면 실패다. 의도한 투명 효과도 글자와 버튼을 구분할 수 있어야 한다. 고정 버튼을 눌렀을 때 뒤쪽 항목이 열리지 않는지 확인한다.
- 이상이 있으면 같은 동작을 다른 환경에서 반복한다. 재현된 환경과 시점을 적는다. 특정 플랫폼에서만 보인다는 이유로 원인을 단정하지 않는다. 수정 후 같은 동작을 다시 녹화해 비교한다.

## 녹화 방법

- Android는 `adb -s <id> shell screenrecord --time-limit 15 /sdcard/<name>.mp4`로 녹화한 뒤 `adb -s <id> pull /sdcard/<name>.mp4`로 가져온다. 매번 새 파일명을 쓴다.
- iOS는 `xcrun simctl io <udid> recordVideo <name>.mov`를 실행하고 조작을 마치면 Ctrl+C로 종료한다. 파일 저장이 끝난 뒤 영상을 재생한다.

## 기록

- 기기명, OS, Android WebView 버전, 확인한 웹 변경, 조작과 결과를 환경별로 적는다. 고정 영역은 움직이는 구간을 근거로 남긴다. 계정 정보와 개인 기록은 공유 자료에서 제외한다.
- 실행이나 녹화가 막히면 확인한 범위와 막힌 단계를 적는다. 기기 부팅이나 앱 실행만으로 통과 처리하지 않는다. 실기기에서만 확인할 수 있는 동작은 별도로 남긴다.
- 테스트를 위해 새로 시작한 서버와 가상 기기만 종료한다.
