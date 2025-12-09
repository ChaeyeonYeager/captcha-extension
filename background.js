let queue = [];
let isProcessing = false;

// OpenAI Vision API (queue 처리)
async function processQueue() {
    if (isProcessing || queue.length === 0) return;

    isProcessing = true;
    const task = queue.shift();  // { tabId, payload }

    const apiKey = await new Promise(resolve => {
        chrome.storage.sync.get("apiKey", r => resolve(r.apiKey));
    });

    try {
        const response = await fetch("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${apiKey}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                model: "gpt-5",
                messages: [
                    {
                        role: "user",
                        content: [
                            { type: "text", text: task.payload.prompt },
                            {
                                type: "image_url",
                                image_url: { url: task.payload.image }
                            }
                        ]
                    }
                ]
            })
        });

        const result = await response.json();
        const answer = result.choices[0].message.content.trim();

        // content.js 로 전달
        chrome.tabs.sendMessage(task.tabId, {
            type: "CAPTCHA_RESULT",
            answer: answer
        });

    } catch (e) {
        console.error("Queue API error:", e);
        chrome.tabs.sendMessage(task.tabId, {
            type: "CAPTCHA_RESULT",
            answer: null
        });
    }

    isProcessing = false;
    processQueue(); // 다음 작업 처리
}

// content.js → API 요청 메시지 받기
chrome.runtime.onMessage.addListener((msg, sender) => {
    if (msg.type === "CAPTCHA_REQUEST") {
        queue.push({
            tabId: sender.tab.id,
            payload: msg.payload
        });
        processQueue();
    }
});
