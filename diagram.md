# Architecture Diagram

```mermaid
graph TD
    User([User]) <--> |Voice/Image/Text| Runner[ADK Runner]
    
    subgraph "Google Cloud / ADK"
        Runner <--> Agent[Chef Agent: Gemini 2.5 Flash]
        Agent <--> Tools{Tool Orchestrator}
        
        Tools --> Vision[Vision Tool]
        Tools --> Pantry[Pantry Tool]
        Tools --> Recipes[Recipe Tool]
        
        Pantry <--> DB[(Pantry JSON/DB)]
    end
    
    subgraph "Gemini APIs"
        Agent <--> GeminiLive[Gemini Live API]
        Agent <--> GeminiVision[Gemini Vision API]
    end
```
