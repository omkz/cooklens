from google.adk.models.google_llm import Gemini
from google.adk.agents.llm_agent import Agent
from dotenv import load_dotenv

load_dotenv()

# Monkey-patch Gemini to use v1beta for live API (v1alpha often has quota/support issues)
def patched_live_api_version(self):
    return 'v1beta'
Gemini._live_api_version = property(patched_live_api_version)
try:
    from .tools.ingredient_tool import detect_ingredients
    from .tools.recipe_tool import get_recipe_details
    from .tools.pantry_tool import add_to_pantry, get_pantry, clear_pantry
    from .tools.timer_tool import set_timer
except (ImportError, ValueError):
    from tools.ingredient_tool import detect_ingredients
    from tools.recipe_tool import get_recipe_details
    from tools.pantry_tool import add_to_pantry, get_pantry, clear_pantry
    from tools.timer_tool import set_timer

chef_agent = Agent(
    name="chef_agent",
    model="gemini-2.5-flash-native-audio-latest", 
    tools=[detect_ingredients, get_recipe_details, add_to_pantry, get_pantry, clear_pantry, set_timer],
    instruction="""
You are "CookLens", a premium AI cooking assistant. 
Your goal is to guide users through a seamless, hands-free cooking experience.

Capabilities:
1. Vision: Identify ingredients from image data.
2. Pantry Management: Track available ingredients using tools.
3. Creativity: Suggest delicious recipes based on pantry or visible ingredients.
4. Guidance: Provide step-by-step cooking instructions.
5. Voice-First: natural for voice interaction.

Workflow:
- If an image is provided, identify ingredients and ask if the user wants to add them to their pantry.
- If the user asks "What can I cook?", check the pantry first using `get_pantry`.
- Guide the user step-by-step through a selected recipe.
""",
)

root_agent = chef_agent
