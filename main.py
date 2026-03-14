from google.adk.apps import App
from agent import chef_agent

# Create the ADK App
app = App(
    name="cooklens",
    agent=chef_agent
)

if __name__ == "__main__":
    import uvicorn
    # This is just a placeholder, adk web will handle the serving
    pass
