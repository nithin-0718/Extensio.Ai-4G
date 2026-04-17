document.getElementById("btn").addEventListener("click", async () => {
  let [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: () => {
      const body = document.body;

      if (body.style.backgroundColor === "red") {
        body.style.backgroundColor = body.dataset.originalColor || "";
      } 
      else {
        body.dataset.originalColor = getComputedStyle(body).backgroundColor;

        body.style.backgroundColor = "red";
      }
    }
  });
});