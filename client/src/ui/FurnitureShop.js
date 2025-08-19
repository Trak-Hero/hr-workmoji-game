// 📁 src/ui/FurnitureShop.js
import { ITEMS } from '../data/FurnitureData.js';

export default class FurnitureShop {
  constructor(scene, furnitureManager, { level = 1, unlockedItems = [] } = {}) {
    this.scene = scene;
    this.furnitureManager = furnitureManager;
    this.level = level;
    this.unlockedItems = unlockedItems;
    this.container = document.getElementById('furniture-shop-ui');
    this.itemsContainer = document.getElementById('furniture-items-container');

    this.render();
  }

  render() {
    this.itemsContainer.innerHTML = '';

    ITEMS.forEach(item => {
      const div = document.createElement('div');
      div.className = 'shop-item';

      const name = document.createElement('h4');
      name.textContent = item.name;
      div.appendChild(name);

      const details = document.createElement('p');
      details.textContent = `Level: ${item.level} | Cost: 🪙 ${item.cost}`;
      div.appendChild(details);

      const useBtn = document.createElement('button');
      useBtn.textContent = 'Use';
      useBtn.disabled = this.level < item.level || this.tokens < item.cost;
      useBtn.onclick = () => this.furnitureManager.startPlacing(item.name);
      div.appendChild(useBtn);

      this.itemsContainer.appendChild(div);
    });
  }

  toggle() {
    const visible = this.container.style.display === 'block';
    this.container.style.display = visible ? 'none' : 'block';
  }
}
