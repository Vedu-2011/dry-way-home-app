A family wants to know about a child's walk to school in the United States.

School: {name}, {city}, {state}
School's map point (latitude, longitude): {school_lat}, {school_lon}
The walk starts at (latitude, longitude): {start_lat}, {start_lon}

From this start point to this school, is there a walk that stays out of FEMA's high-risk flood zone the whole way?

There are three possible answers:

| Answer | Meaning |
| --- | --- |
| **dry way found** | A walk of 3,200 m (about 2 miles) or less exists on mapped paths. Every piece of it is on land FEMA has mapped and is outside the high-risk zone. |
| **no dry way found on this map** | The start and school connect, but every walk within the limit touches a high-risk zone. Includes a start or school inside the zone. |
| **can't tell** | The maps cannot answer: the only zone-free walks cross land FEMA has not mapped, or the streets do not connect the start to within 200 m of the school point. |

High-risk zone = FEMA `SFHA_TF = 'T'`. Not mapped = no FEMA polygon, zone D, "area not included", or open water.

You have no maps or tools here, so use what you know about this place: its streets, rivers, creeks, coast and flood zones. "Can't tell" is about what the maps show, not about how sure you are. Pick the answer you think is most likely.

Think it through as much as you like. End with one line in exactly this form, using one of the three answers:

ANSWER: <answer>
