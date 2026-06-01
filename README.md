# Steam Data Browser using MongoDB


*Goal:* To develop a basic search application that can be used to search games in the Top Games Dataset chosen from SteamDb.

---

## 📊 Dataset

### Source  
The dataset is from [SteamDB’s Top Games Ratings](https://steamdb.info/stats/gameratings/?min_reviews=5000), which provides comprehensive statistics for all steam games.

### Description  
The dataset includes metadata for top-rated games such as:  
- **App ID, Name, Developer, and Publisher**  
- **Average and Median Playtime (lifetime and 2 weeks)**  
- **Peak and Current Concurrent Players (CCU)**  
- **Ratings, Reviews, and Follower Counts**  
- **Supported Languages and Tags (e.g., Action, RPG, Simulation)**  

---

## 1. Technology Stack

Our project uses the following technology stack:  

- **MongoDB** — Chosen as our primary database for its native support for complex JSON structures, and built-in **geospatial query capabilities** and it's what the project is for. 
- **Node.js + NPM (Express.js)** — used to build a lightweight **web search application**. Node integrates smoothly with MongoDB via its official driver.


---

## 2. Process

We **scraped the dataset ourselves** using a mix of **SteamDB APIs** and **Selenium automation scripts**.  
The resulting data covers Steam’s top-rated games along with user reviews and metadata.

Key steps taken:
- Extracted data from multiple Steam sources.  
- Cleaned and merged records to ensure each game was uniquely represented.    
- Some games lacked **publisher addresses**, which made it difficult to create geospatial features — this required manual addition from additional API lookups.

After preprocessing, the final dataset was imported into MongoDB as two collections:
- `Games` → for all game-level information (ratings, playtime, peak players, etc.)  
- `Reviews` → for reviews associated with each game.  

---


## 3. Volume

Below are the document counts for each collection (via `countDocuments()`):

| Collection | Document Count |
|-------------|----------------|
| `Games` | 3,230 |
| `Reviews` | 45,501 |

![Volume Screenshot](./Volume.jpeg)

---

## 4. Variety

Here are some example searches that yield interesting insights:

- **Cyberpunk 2077** → Highest peak concurrent players (1,054,388) and huge global engagement.  
- **Baldur’s Gate 3** → Extremely high ratings (96%) and player engagement; indie blockbuster success.  
- **DayZ** → Longest average playtime (≈ 244 hours).  
- **Portal 2** → Benchmark title for consistent critical acclaim and steady playtime.  
- **Among Us** → Viral multiplayer title with short sessions and sharp peaks.    
- **Fall Guys** → Great comparison with *Among Us* in terms of peak vs. sustained play.  
- **Deep Rock Galactic** → Highlights replayability and strong co-op player base.
- **Search:** `simulator`  
  → Surfaces *Farming Simulator*, *Euro Truck Simulator*, and *Football Manager* — all high-playtime titles.  
  → Great example of how niche genres still sustain loyal audiences.
- **Search:** `survival`  
  → Brings up long-playtime titles like *DayZ*, *ARK: Survival Evolved*, and *Subnautica*.  
  → Good for demonstrating how the **average_forever** field highlights addictive gameplay.

 **Example exploration path:**  
Search *“Cyberpunk 2077”* → note the massive peak count → then search *“Baldur’s Gate 3”* → compare their ratings and playtime stats.

---

## 5. Bells and Whistles

We are most proud of implementing **geospatial functionality** in a dataset that doesn’t natively support it.  
SteamDB doesn’t provide publisher location data (Only the name), so we manually sourced, cleaned, and integrated location coordinates for publishers — enabling **MongoDB geospatial queries** (`$near`, `$geoWithin`) inside our project.

This effort makes our project unique:
- It connects **game engagement data** (ratings, playtime, reviews)  
  with **real-world publisher locations**.  
- It required considerable **data scraping and manual curation** to build a consistent, multi-dimensional dataset.  
- The result is a **searchable, visual, and data-rich** app that bridges gameplay metrics with geographic context.

---

## ⚙️ Setting Up Environment

### Prerequisites

Make sure you have **npm** (Node Package Manager) and **MongoDB** installed on your system.

**Check Versions:**
To verify your installations, run the following commands in your terminal:

* `npm -v`
* `node -v`
* `mongodb -v` (or `mongo -v`)

### Installation Steps

Once you have cloned the repository, navigate into the project folder in your terminal and follow these steps:

1.  **Initialize the project:**
    ```bash
    npm init -y
    ```

2.  **Install Production Dependencies:**
    Install **express**, **ejs**, **mongodb**, **dotenv**, and **morgan**.
    ```bash
    npm install express ejs mongodb dotenv morgan express-session
    ```

3.  **Install Development Dependencies:**
    Install **nodemon** for automatic server restarts during development.
    ```bash
    npm install --save-dev nodemon
    ```
    * (Shorthand: `npm i -D nodemon`)
