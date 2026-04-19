#!/usr/bin/env python3
"""
Extract sticker file IDs from CardGame8 sticker pack and generate CARD_MAP
Uses requests library instead of aiogram to avoid connection issues
"""

import requests
import json
from config import TOKEN

def extract_stickers():
    # Telegram API endpoint
    url = f"https://api.telegram.org/bot{TOKEN}/getStickerSet"
    params = {"name": "CardGame8"}
    
    print("Fetching sticker set information...")
    try:
        response = requests.get(url, params=params, timeout=10)
        response.raise_for_status()
        data = response.json()
        
        if not data.get("ok"):
            print(f"❌ Error: {data.get('description', 'Unknown error')}")
            return
        
        stickers = data["result"]["stickers"]
        print(f"✅ Found {len(stickers)} stickers in CardGame8 pack\n")
        
    except requests.exceptions.RequestException as e:
        print(f"❌ Network error: {e}")
        print("\n⚠️  No internet connection detected.")
        print("Since we can't fetch the stickers online, please:")
        print("1. Add the CardGame8 sticker pack: https://t.me/addstickers/CardGame8")
        print("2. Right-click each sticker and copy the file ID")
        print("3. Paste them below in order:\n")
        manual_entry(stickers=None)
        return
    
    # Ranks in order: k,q,j,10,9,8,7,6,5,4,3,2,a (ace=1)
    ranks = ['K', 'Q', 'J', '10', '9', '8', '7', '6', '5', '4', '3', '2', 'A']
    
    # Suits in order: spade, heart, diamond, flower (club)
    suits = {
        0: ('♠️', 'Spades'),
        1: ('♥️', 'Hearts'),
        2: ('♦️', 'Diamonds'),
        3: ('♣️', 'Clubs')
    }
    
    # Generate CARD_MAP
    # IMPORTANT: CardGame8 pack uses RANK-MAJOR order, not suit-major!
    # Each rank group: K♠️, K♥️, K♦️, K♣️, then Q♠️, Q♥️, Q♦️, Q♣️, etc.
    # Updated 18 April 2026 to match actual pack layout
    card_map = {}
    
    for idx, sticker in enumerate(stickers):
        # Actual CardGame8 pack order is rank-major:
        # K♠️, K♥️, K♦️, K♣️, Q♠️, Q♥️, Q♦️, Q♣️, ..., A♣️
        rank_idx = idx // 4   # 0-12
        suit_idx = idx % 4    # 0-3
        
        if rank_idx >= 13:
            print(f"⚠️  Warning: More than 52 stickers found at index {idx}")
            break
        
        rank = ranks[rank_idx]
        suit_emoji, suit_name = suits[suit_idx]
        card_key = f"{rank}{suit_emoji}"
        file_id = sticker["file_id"]
        
        card_map[card_key] = file_id
        print(f"✅ {card_key:5} -> {file_id[:30]}...")
    
    # Generate Python code
    print("\n" + "="*60)
    print("CARD_MAP for stickers.py:")
    print("="*60 + "\n")
    
    code = "CARD_MAP = {\n"
    for card, file_id in card_map.items():
        code += f'    "{card}": "{file_id}",\n'
    code += "}\n"
    
    print(code)
    
    # Save to file
    with open("stickers_generated.py", "w") as f:
        f.write(code)
    
    print("\n✅ Saved to stickers_generated.py")
    print(f"📊 Total cards mapped: {len(card_map)}/52")

def manual_entry(stickers=None):
    """Fallback for manual entry when no internet"""
    print("Manual Sticker ID Entry")
    print("-" * 60)
    print("Enter the 52 sticker file IDs in order:")
    # Updated 18 April 2026: CardGame8 uses RANK-MAJOR order (not suit-major)
    print("Order: K♠️, K♥️, K♦️, K♣️")
    print("       Q♠️, Q♥️, Q♦️, Q♣️")
    print("       J♠️, J♥️, J♦️, J♣️")
    print("       ...")
    print("       A♠️, A♥️, A♦️, A♣️")
    print("\nEnter each file ID on a new line (or paste all 52 at once):")
    print("Press Ctrl+D when done (Ctrl+Z on Windows)\n")
    
    file_ids = []
    try:
        while True:
            line = input().strip()
            if line:
                file_ids.append(line)
    except EOFError:
        pass
    
    if len(file_ids) != 52:
        print(f"\n❌ Expected 52 file IDs, got {len(file_ids)}")
        return
    
    # Ranks in order: k,q,j,10,9,8,7,6,5,4,3,2,a
    ranks = ['K', 'Q', 'J', '10', '9', '8', '7', '6', '5', '4', '3', '2', 'A']
    
    # Suits in order: spade, heart, diamond, club
    suits = {
        0: '♠️',
        1: '♥️',
        2: '♦️',
        3: '♣️'
    }
    
    card_map = {}
    for idx, file_id in enumerate(file_ids):
        suit_idx = idx // 13
        rank_idx = idx % 13
        
        rank = ranks[rank_idx]
        suit = suits[suit_idx]
        card_key = f"{rank}{suit}"
        card_map[card_key] = file_id
    
    # Generate Python code
    print("\n" + "="*60)
    print("CARD_MAP for stickers.py:")
    print("="*60 + "\n")
    
    code = "CARD_MAP = {\n"
    for card, file_id in card_map.items():
        code += f'    "{card}": "{file_id}",\n'
    code += "}\n"
    
    print(code)
    
    # Save to file
    with open("stickers_generated.py", "w") as f:
        f.write(code)
    
    print("✅ Saved to stickers_generated.py")
    print(f"📊 Total cards mapped: {len(card_map)}/52")

if __name__ == "__main__":
    extract_stickers()
