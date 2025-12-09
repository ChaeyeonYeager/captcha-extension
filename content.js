// 중복 실행 방지
if (window._captchaRunning) return;
window._captchaRunning = true;

console.log("[CAPTCHA] Content script loaded.");

let solving = false;
const MAX_RETRY = 20;

// Vision API 요청 → background.js 로 보냄
function requestSolve(image, question) {
    return new Promise(resolve => {
        chrome.runtime.sendMessage(
            {
                type: "CAPTCHA_REQUEST",
                payload: {
                    image: image,
                    prompt: `문제: ${question}\n정답만 출력. 설명 금지.`
                }
            },
            () => {}
        );

        // 응답 기다림
        chrome.runtime.onMessage.addListener(function listener(msg) {
            if (msg.type === "CAPTCHA_RESULT") {
                chrome.runtime.onMessage.removeListener(listener);
                resolve(msg.answer);
            }
        });
    });
}

// 실패 감지
function isFail() {
    const input = document.querySelector("#rcpt_answer");
    const msg = document.querySelector("#rcpt_info");

    if (!input) return false;

    if (input.value === "") return true;

    if (msg && msg.innerText.includes("일치") || msg.innerText.includes("다시"))
        return true;

    return false;
}

// 새로고침 버튼 클릭
function refreshCaptcha() {
    const btn = document.querySelector("#cpt_refresh");
    if (btn) btn.click();
}

// 핵심: 맞을 때까지 반복
async function solveUntilSuccess() {
    if (solving) return;
    solving = true;

    for (let i = 0; i < MAX_RETRY; i++) {
        const img = document.querySelector("#rcpt_img");
        const q = document.querySelector("#rcpt_info");
        const input = document.querySelector("#rcpt_answer");
        const submit = document.querySelector("#cpt_confirm");

        if (!img || !input || !submit) {
            solving = false;
            return;
        }

        console.log(`[CAPTCHA] Attempt ${i + 1}`);

        // Vision API 요청
        const answer = await requestSolve(img.src, q.innerText);

        if (!answer) {
            console.log("Answer error → Refreshing…");
            refreshCaptcha();
            await new Promise(r => setTimeout(r, 1500));
            continue;
        }

        // 입력 & 제출
        input.value = answer;
        submit.click();

        await new Promise(r => setTimeout(r, 2000));

        if (!isFail()) {
            console.log("[CAPTCHA] SUCCESS!");
            solving = false;
            return;
        }

        console.log("[CAPTCHA] FAIL → retry");
        refreshCaptcha();
        await new Promise(r => setTimeout(r, 1500));
    }

    console.log("[CAPTCHA] FAILED after MAX_RETRY");
    solving = false;
}

// 주기적으로 캡챠 감지
setInterval(() => {
    const img = document.querySelector("#rcpt_img");
    if (img && !solving) solveUntilSuccess();
}, 1500);
