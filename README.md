# INJE SPEEDIUM SD MOTO GP

강원도 인제스피디움(풀코스 / 북코스 / 남코스)의 실제 고저차와 19개 코너를 커스터마이징 가능한 3D SD 캐릭터·바이크로 달리는 React + Vite + Three.js 브라우저 레이싱 게임입니다.

## Google AI Studio Build / Cloud Run 배포 방법

### 방법 A: GitHub 연동 (추천)
1. 이 폴더를 GitHub 새 저장소에 푸시합니다:
   ```bash
   git init
   git add .
   git commit -m "Initial Inje Speedium SD Moto GP"
   git branch -M main
   git remote add origin https://github.com/<아이디>/<저장소명>.git
   git push -u origin main
   ```
2. [Google AI Studio (Build)](https://aistudio.google.com/apps)에 접속합니다.
3. **Import from GitHub**로 방금 올린 저장소를 선택합니다.
4. 미리보기에서 바로 플레이하고, 우측 상단 **Deploy to Cloud Run** 버튼으로 공개 URL을 생성할 수 있습니다.

### 방법 B: 로컬 실행 (Node.js 18+)
```bash
npm install
npm run dev
```
