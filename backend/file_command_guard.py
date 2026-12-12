"""Conservative fallback for unhandled local-action requests; never executes actions."""
import re

HELP = ("No file operation was performed. For a new file, say: Create file notes.txt with text Hello. "
        "To append, say: Append to file notes.txt with text More notes. "
        "To read, say: Read notes.txt. Writes support TXT and MD in JARVIS_Workspace only, with approval. "
        "A successful write reports its actual path.")


def unhandled_file_request(message):
    text = re.sub(r"\s+", " ", message.strip().lower())
    if re.match(r"^(?:please\s+)?file\s+(?:named|called|name)\b", text):
        return "Please say whether to create or append to the file, using a .txt or .md filename. No file operation was performed."
    # Past-tense or incomplete speech is ambiguous; never infer an executed action.
    if re.match(r'^(?:please\s+)?(?:created|appended|saved)\b.*\b(?:file|document)\b', text):
        return "No file operation was performed. Did you mean to create or append to a file? Please repeat the command using create or append to."
    if re.match(r'^(?:please\s+)?(?:text\s+|markdown\s+)?file\b', text) and re.search(r'\b(?:containing|with\s+(?:the\s+)?(?:sentence|text|content))\b', text):
        return "No file operation was performed. Please start with Create a text file named, or Append to the text file named."
    # Only intercept likely action requests, not general questions about files.
    prefix = r"^(?:(?:please|hey|friday)\s+)*(?:(?:can|could|would|will) you\s+)?"
    if re.search(prefix + r"(?:create|make|write|save|open|read|show|find|search|list|edit|modify|delete|remove|rename|move|copy|append|update|replace)\b", text):
        if re.search(r"\b(?:files?|folders?|documents?|desktop|directories|directory|filenotes)\b|\b[\w-]+\.[a-z0-9]{1,12}\b", text):
            return HELP
        if re.search(prefix + r"(?:append\b|(?:read|open|show|edit|modify|delete|remove|rename|move|save)\s+(?:it|that|this|them)\b)", text):
            return HELP
    if re.search(r"^where\b.*\b(?:sav(?:e|ed)|creat(?:e|ed)|stor(?:e|ed)|file|desktop)\b|^where\s+(?:is|are)\s+.*\b(?:files?|documents?)\b", text):
        return "I cannot verify a file location from conversation alone. A successful approved workspace write reports its actual path. Use Find files or Read notes.txt to check authorized folders."
    return None
