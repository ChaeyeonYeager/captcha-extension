(function() {

    // 중복 실행 방지 플래그
    if (window._captchaRunning) {
        console.log("[CAPTCHA] Content already running.");
        return;
    }
    window._captchaRunning = true;

    console.log("[CAPTCHA] Content script loaded.");

    let solving = false;
    const MAX_RETRY = 20;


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

            chrome.runtime.onMessage.addListener(function listener(msg) {
                if (msg.type === "CAPTCHA_RESULT") {
                    chrome.runtime.onMessage.removeListener(listener);
                    resolve(msg.answer);
                }
            });
        });
    }


    function isFail() {
        const input = document.querySelector("#rcpt_answer");
        const msg = document.querySelector("#rcpt_info");

        if (!input) return false;

        // 틀렸을 때 input value는 비워짐
        if (input.value === "") return true;

        if (msg && (msg.innerText.includes("일치") || msg.innerText.includes("다시")))
            return true;

        return false;
    }


    function refreshCaptcha() {
        const btn = document.querySelector("#cpt_refresh");
        if (btn) btn.click();
        else {
            const img = document.querySelector("#rcpt_img");
            if (img) img.click();
        }
    }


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

            const answer = await requestSolve(img.src, q.innerText);

            if (!answer) {
                console.log("[CAPTCHA] No answer returned → Refreshing…");
                refreshCaptcha();
                await new Promise(r => setTimeout(r, 1500));
                continue;
            }

            input.value = answer;
            submit.click();

            await new Promise(r => setTimeout(r, 2000));

            if (!isFail()) {
                console.log("[CAPTCHA] SUCCESS!");
                solving = false;
                return;
            }

            console.log("[CAPTCHA] FAIL → Retrying");
            refreshCaptcha();
            await new Promise(r => setTimeout(r, 1500));
        }

        console.log("[CAPTCHA] FAILED after max retry");
        solving = false;
    }


    setInterval(() => {
        const img = document.querySelector("#rcpt_img");
        if (img && !solving) {
            console.log("[CAPTCHA] Detected. Starting solver…");
            solveUntilSuccess();
        }
    }, 1500);

})();
