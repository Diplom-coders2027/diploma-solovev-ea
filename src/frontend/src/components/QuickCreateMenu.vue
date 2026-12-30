<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue';
import axios from 'axios';
import { API_URL as API } from '../api';

interface Person {
  id: number;
  name: string;
}

interface Place {
  id: number;
  name: string;
  region: string | null;
}

defineProps<{
  persons: Person[];
}>();

const emit = defineEmits<{
  (e: 'created', type: 'story' | 'event' | 'place'): void;
  (e: 'focus-person'): void;
}>();

const menuOpen = ref(false);
const menuWrap = ref<HTMLElement | null>(null);
const activeModal = ref<'story' | 'event' | 'place' | null>(null);
const saving = ref(false);
const places = ref<Place[]>([]);

// История
const storyTitle = ref('');
const storyYear = ref('');
const storyContent = ref('');
const storyPersonIds = ref<number[]>([]);

// Событие
const eventTitle = ref('');
const eventDate = ref('');
const eventPlaceId = ref<number | null>(null);
const eventDescription = ref('');
const eventPersonIds = ref<number[]>([]);

// Место
const placeName = ref('');
const placeRegion = ref('');
const placeDescription = ref('');

async function loadPlaces() {
  try {
    const res = await axios.get<Place[]>(`${API}/archive/places`);
    places.value = res.data;
  } catch (e) {
    console.error(e);
  }
}

function togglePerson(list: number[], id: number) {
  const idx = list.indexOf(id);
  if (idx === -1) list.push(id);
  else list.splice(idx, 1);
}

async function openModal(type: 'story' | 'event' | 'place' | 'person') {
  menuOpen.value = false;
  if (type === 'person') {
    emit('focus-person');
    return;
  }
  if (type === 'event') {
    await loadPlaces();
  }
  activeModal.value = type;
}

function closeModal() {
  activeModal.value = null;
}

async function submitStory() {
  if (!storyTitle.value.trim() || !storyContent.value.trim()) return;
  saving.value = true;
  try {
    await axios.post(`${API}/archive/stories`, {
      title: storyTitle.value.trim(),
      year: storyYear.value.trim() || null,
      content: storyContent.value.trim(),
      personIds: storyPersonIds.value,
    });
    storyTitle.value = '';
    storyYear.value = '';
    storyContent.value = '';
    storyPersonIds.value = [];
    closeModal();
    emit('created', 'story');
  } catch (e) {
    alert('Не удалось сохранить историю');
    console.error(e);
  } finally {
    saving.value = false;
  }
}

async function submitEvent() {
  if (!eventTitle.value.trim()) return;
  saving.value = true;
  try {
    await axios.post(`${API}/archive/events`, {
      title: eventTitle.value.trim(),
      date: eventDate.value || null,
      placeId: eventPlaceId.value,
      description: eventDescription.value.trim() || null,
      personIds: eventPersonIds.value,
    });
    eventTitle.value = '';
    eventDate.value = '';
    eventPlaceId.value = null;
    eventDescription.value = '';
    eventPersonIds.value = [];
    closeModal();
    emit('created', 'event');
  } catch (e) {
    alert('Не удалось сохранить событие');
    console.error(e);
  } finally {
    saving.value = false;
  }
}

async function submitPlace() {
  if (!placeName.value.trim()) return;
  saving.value = true;
  try {
    await axios.post(`${API}/archive/places`, {
      name: placeName.value.trim(),
      region: placeRegion.value.trim() || null,
      description: placeDescription.value.trim() || null,
    });
    placeName.value = '';
    placeRegion.value = '';
    placeDescription.value = '';
    closeModal();
    emit('created', 'place');
  } catch (e) {
    alert('Не удалось сохранить место');
    console.error(e);
  } finally {
    saving.value = false;
  }
}

function onDocClick(e: MouseEvent) {
  if (menuWrap.value && !menuWrap.value.contains(e.target as Node)) {
    menuOpen.value = false;
  }
}

onMounted(() => document.addEventListener('click', onDocClick));
onBeforeUnmount(() => document.removeEventListener('click', onDocClick));
</script>
<template>
  <div class="quick-create" ref="menuWrap">
    <button
      type="button"
      class="create-trigger"
      :aria-expanded="menuOpen"
      @click="menuOpen = !menuOpen"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
      <span>Добавить</span>
    </button>

    <Transition name="drop">
      <div v-if="menuOpen" class="create-menu" role="menu">
        <div class="menu-title">Добавить</div>

        <button type="button" class="menu-row" role="menuitem" @click="openModal('story')">
          <span class="menu-ico">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
              <path d="M14 3v6h6M8 13h8M8 17h5" />
            </svg>
          </span>
          <span>Историю</span>
        </button>

        <button type="button" class="menu-row" role="menuitem" @click="openModal('event')">
          <span class="menu-ico">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3" y="5" width="18" height="16" rx="2" />
              <path d="M16 3v4M8 3v4M3 10h18" />
            </svg>
          </span>
          <span>Событие</span>
        </button>

        <button type="button" class="menu-row" role="menuitem" @click="openModal('person')">
          <span class="menu-ico">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 20c1.5-4 5-6 8-6s6.5 2 8 6" />
            </svg>
          </span>
          <span>Персону</span>
        </button>

        <button type="button" class="menu-row" role="menuitem" @click="openModal('place')">
          <span class="menu-ico">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z" />
              <circle cx="12" cy="11" r="2" />
            </svg>
          </span>
          <span>Место</span>
        </button>
      </div>
    </Transition>

    <Teleport to="body">
      <!-- Модалка: Новая история -->
      <Transition name="modal-fade">
        <div v-if="activeModal === 'story'" class="qc-modal-overlay" @click.self="closeModal">
          <div class="qc-modal" role="dialog" aria-modal="true">
            <div class="qc-modal-head">
              <h3>Добавить историю</h3>
              <button type="button" class="qc-close-x" @click="closeModal">✕</button>
            </div>
            <form @submit.prevent="submitStory">
              <div class="qc-grid-2">
                <label class="qc-label">
                  Заголовок
                  <input v-model="storyTitle" type="text" placeholder="Как дед строил мост..." required />
                </label>
                <label class="qc-label">
                  Год или период
                  <input v-model="storyYear" type="text" placeholder="1968" />
                </label>
              </div>

              <label class="qc-label">
                Текст истории
                <textarea
                  v-model="storyContent"
                  rows="5"
                  placeholder="Запишите семейное предание, воспоминание или случай из жизни..."
                  required
                ></textarea>
              </label>

              <div v-if="persons.length" class="qc-chips-field">
                <span class="qc-field-lbl">Участники истории</span>
                <div class="qc-chips-wrap">
                  <button
                    v-for="p in persons"
                    :key="p.id"
                    type="button"
                    :class="['qc-chip', { selected: storyPersonIds.includes(p.id) }]"
                    @click="togglePerson(storyPersonIds, p.id)"
                  >
                    {{ p.name }}
                  </button>
                </div>
              </div>

              <div class="qc-buttons">
                <button type="button" @click="closeModal">Отмена</button>
                <button type="submit" class="primary" :disabled="saving">Сохранить</button>
              </div>
            </form>
          </div>
        </div>
      </Transition>

      <!-- Модалка: Новое событие -->
      <Transition name="modal-fade">
        <div v-if="activeModal === 'event'" class="qc-modal-overlay" @click.self="closeModal">
          <div class="qc-modal" role="dialog" aria-modal="true">
            <div class="qc-modal-head">
              <h3>Добавить событие</h3>
              <button type="button" class="qc-close-x" @click="closeModal">✕</button>
            </div>
            <form @submit.prevent="submitEvent">
              <label class="qc-label">
                Название события
                <input v-model="eventTitle" type="text" placeholder="Свадьба, переезд в Красноярск..." required />
              </label>

              <div class="qc-grid-2">
                <label class="qc-label">
                  Дата
                  <input v-model="eventDate" type="date" />
                </label>
                <label class="qc-label">
                  Место
                  <select v-model="eventPlaceId">
                    <option :value="null">Не выбрано</option>
                    <option v-for="pl in places" :key="pl.id" :value="pl.id">
                      {{ pl.name }}{{ pl.region ? ` (${pl.region})` : '' }}
                    </option>
                  </select>
                </label>
              </div>

              <label class="qc-label">
                Описание
                <textarea v-model="eventDescription" rows="3" placeholder="Подробности события..."></textarea>
              </label>

              <div v-if="persons.length" class="qc-chips-field">
                <span class="qc-field-lbl">Связанные персоны</span>
                <div class="qc-chips-wrap">
                  <button
                    v-for="p in persons"
                    :key="p.id"
                    type="button"
                    :class="['qc-chip', { selected: eventPersonIds.includes(p.id) }]"
                    @click="togglePerson(eventPersonIds, p.id)"
                  >
                    {{ p.name }}
                  </button>
                </div>
              </div>

              <div class="qc-buttons">
                <button type="button" @click="closeModal">Отмена</button>
                <button type="submit" class="primary" :disabled="saving">Сохранить</button>
              </div>
            </form>
          </div>
        </div>
      </Transition>

      <!-- Модалка: Новое место -->
      <Transition name="modal-fade">
        <div v-if="activeModal === 'place'" class="qc-modal-overlay" @click.self="closeModal">
          <div class="qc-modal" role="dialog" aria-modal="true">
            <div class="qc-modal-head">
              <h3>Добавить место</h3>
              <button type="button" class="qc-close-x" @click="closeModal">✕</button>
            </div>
            <form @submit.prevent="submitPlace">
              <label class="qc-label">
                Название населённого пункта или адреса
                <input v-model="placeName" type="text" placeholder="г. Красноярск, с. Шушенское..." required />
              </label>

              <label class="qc-label">
                Регион / Страна
                <input v-model="placeRegion" type="text" placeholder="Красноярский край, Россия" />
              </label>

              <label class="qc-label">
                Чем связано с семьёй
                <textarea v-model="placeDescription" rows="3" placeholder="Родовое гнездо, место учёбы или работы..."></textarea>
              </label>

              <div class="qc-buttons">
                <button type="button" @click="closeModal">Отмена</button>
                <button type="submit" class="primary" :disabled="saving">Сохранить</button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
<style>
.quick-create {
  position: relative;
  display: inline-block;
}

.create-trigger {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  font-size: 14px;
  font-weight: 500;
  color: var(--on-accent);
  background: var(--accent);
  border: 1px solid var(--accent);
  border-radius: 999px;
  cursor: pointer;
  transition: background-color 0.15s, transform 0.2s var(--ease), box-shadow 0.2s;
}
.create-trigger:hover {
  background: var(--accent-hover);
  border-color: var(--accent-hover);
  transform: translateY(-1px);
  box-shadow: 0 6px 16px var(--accent-ring);
}
.create-trigger svg {
  width: 15px;
  height: 15px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2.2;
  stroke-linecap: round;
}

.create-menu {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  width: 224px;
  background: var(--bg-elevated);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-lg);
  overflow: hidden;
  z-index: 300;
}
.menu-title {
  padding: 12px 16px 10px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  border-bottom: 1px solid var(--border-color);
}
.menu-row {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 11px 16px;
  font-size: 14px;
  font-weight: 400;
  color: var(--text-primary);
  background: transparent;
  border: none;
  border-radius: 0;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.15s;
}
.menu-row:hover {
  background: var(--bg-hover);
}
.menu-ico {
  width: 22px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--accent);
  flex-shrink: 0;
}
.menu-ico svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.75;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.drop-enter-active,
.drop-leave-active {
  transition: opacity 0.16s, transform 0.2s var(--ease);
}
.drop-enter-from,
.drop-leave-to {
  opacity: 0;
  transform: translateY(-6px) scale(0.97);
}

/* Модалки (вынесены в body через Teleport) */
.qc-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(10, 10, 12, 0.6);
  backdrop-filter: blur(5px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2500;
  padding: 20px;
}
.qc-modal {
  background: var(--bg-elevated);
  padding: 26px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  max-width: 520px;
  width: 100%;
  max-height: calc(100vh - 40px);
  overflow-y: auto;
  box-shadow: var(--shadow-lg);
  color: var(--text-primary);
}
.qc-modal-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 18px;
}
.qc-modal-head h3 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}
.qc-close-x {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 1px solid var(--border-input);
  background: transparent;
  color: var(--text-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  cursor: pointer;
}

.qc-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
@media (max-width: 520px) {
  .qc-grid-2 { grid-template-columns: 1fr; }
}

.qc-label {
  display: block;
  margin-bottom: 14px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary);
}
.qc-label input,
.qc-label select,
.qc-label textarea {
  display: block;
  width: 100%;
  margin-top: 6px;
  padding: 10px 12px;
  font-size: 14px;
  font-family: inherit;
  border: 1px solid var(--border-input);
  border-radius: var(--radius-sm);
  background: var(--bg-input);
  color: var(--text-primary);
  outline: none;
}
.qc-label textarea {
  resize: vertical;
  min-height: 80px;
  line-height: 1.5;
}
.qc-label input:focus,
.qc-label select:focus,
.qc-label textarea:focus {
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--accent-ring);
}

.qc-chips-field {
  margin-bottom: 14px;
}
.qc-field-lbl {
  display: block;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary);
  margin-bottom: 8px;
}
.qc-chips-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  max-height: 110px;
  overflow-y: auto;
}
.qc-chip {
  padding: 5px 12px;
  font-size: 12px;
  border-radius: 999px;
  border: 1px solid var(--border-input);
  background: var(--bg-secondary);
  color: var(--text-secondary);
  cursor: pointer;
}
.qc-chip.selected {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--on-accent);
}

.qc-buttons {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  margin-top: 20px;
}
.qc-buttons button {
  padding: 9px 18px;
  font-size: 14px;
  font-weight: 500;
  border-radius: 999px;
  border: 1px solid var(--border-input);
  background: transparent;
  color: var(--text-primary);
  cursor: pointer;
}
.qc-buttons button.primary {
  background: var(--accent);
  color: var(--on-accent);
  border-color: var(--accent);
}
</style>
