import time
import ollama
import config

client = ollama.Client()

messages = [
    {
        "role": "user",
        "content": "Explain what Python is in three short sentences."
    }
]

options = {
    "num_ctx": int(config.NUM_CTX),
    "num_predict": 80
}

print("Testing cold and warm response...")

for i in range(2):
    start = time.perf_counter()

    response = client.chat(
        model=config.MODEL,
        messages=messages,
        options=options
    )

    elapsed = time.perf_counter() - start
    data = response.model_dump()

    print(f"\nRun {i + 1}: {elapsed:.2f}s total")
    print("Prompt tokens:", data.get("prompt_eval_count"))
    print("Generated tokens:", data.get("eval_count"))
    print(
        "Generation time:",
        round(data.get("eval_duration", 0) / 1e9, 2),
        "seconds"
    )
    print("Reply:", data["message"]["content"][:250])