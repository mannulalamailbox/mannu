import urllib.request
import subprocess
import time
import sys

URL = "https://vividly-chatbot-b5781.web.app"
SITE_TARGET = "vividly-chatbot-b5781"
MAX_RETRIES = 10

def check_site():
    try:
        print(f"Checking {URL}...")
        with urllib.request.urlopen(URL) as response:
            html = response.read().decode('utf-8')
            # Firebase "Site Not Found" usually clearly says so in title or body
            if "Site Not Found" in html or "<title>404 Not Found</title>" in html:
                return False
            # Also check for our app specific markers
            if "ViViDly" in html or "chat-area" in html:
                return True
            # Fallback: if it's not "Site Not Found", it might be another error, 
            # but if it's not the generic 404, we assume it's "Live" content of some sort.
            # But let's be strict about "Site Not Found".
            return True
    except urllib.error.HTTPError as e:
        print(f"HTTP Error: {e.code}")
        # 404 from the server itself (not the hosting 'Site Not Found' page which is 404 but serves content)
        return False
    except Exception as e:
        print(f"Error checking site: {e}")
        return False

def rollback():
    print(f"Rolling back {SITE_TARGET}...")
    # Use npx firebase hosting:rollback --force to avoid prompts
    # Note: --force might not be the flag for rollback confirmation suppression, 
    # but 'rollback' typically implies taking the previous one. 
    # Actually, the command is 'firebase hosting:rollback [site]'. 
    # To run non-interactively with npx, we might need to handle input or trust it defaults.
    # Let's try adding --non-interactive
    
    cmd = ["npx", "firebase", "hosting:rollback", SITE_TARGET, "--non-interactive", "--force"]
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        print("Rollback failed:")
        print(result.stderr)
        return False
    print("Rollback command successful.")
    print(result.stdout)
    return True

def main():
    for i in range(MAX_RETRIES):
        print(f"--- Attempt {i+1}/{MAX_RETRIES} ---")
        if check_site():
            print("\nSUCCESS: Found a live working version!")
            print(f"Visit: {URL}")
            sys.exit(0)
        else:
            print("Site shows 'Site Not Found' (or is invalid).")
            success = rollback()
            if not success:
                print("Could not rollback further or error occurred.")
                break
            print("Waiting 5 seconds for propagation...")
            time.sleep(5)
    
    print("\nFAILED: Could not find a working version after max retries.")
    sys.exit(1)

if __name__ == "__main__":
    main()
