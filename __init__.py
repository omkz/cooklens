from .agent import chef_agent as root_agent

# Exposing root_agent for ADK loader
__all__ = ["root_agent"]
