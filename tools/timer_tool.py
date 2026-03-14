import time
import threading

def set_timer(minutes: float, task_name: str) -> str:
    """Set a timer for a cooking task."""
    seconds = int(minutes * 60)
    
    # In a real app, this would integrate with a notification system or frontend websocket
    # For the agent, we return a confirmation and spin up a background thread
    def timer_thread():
        time.sleep(seconds)
        print(f"\n🔔 TIMER FINISHED: {task_name} is ready!")
    
    thread = threading.Thread(target=timer_thread)
    thread.start()
    
    return f"Timer set for {task_name} for {minutes} minutes. I'll alert you when it's done."
