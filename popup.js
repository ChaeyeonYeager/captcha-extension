document.addEventListener("DOMContentLoaded", () => {
    const input = document.getElementById("apiKeyInput");
    const status = document.getElementById("status");

    // Load stored key
    chrome.storage.sync.get("apiKey", data => {
        if (data.apiKey) input.value = data.apiKey;
    });

    // Save key
    document.getElementById("saveBtn").addEventListener("click", () => {
        chrome.storage.sync.set({ apiKey: input.value }, () => {
            status.innerText = "Saved!";
        });
    });
});
