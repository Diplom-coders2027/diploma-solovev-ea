<script setup lang="ts">
import { ref, onMounted } from 'vue';
import axios from 'axios';
import { API_URL as API } from '../api';
import ErrorState from './ErrorState.vue';

interface PersonShort {
  id: number;
  name: string;
  photoUrl?: string | null;
}

interface PlaceItem {
  id: number;
  name: string;
  region: string | null;
  description: string | null;
  _count?: { events: number };
}

interface EventItem {
  id: number;
  title: string;
  date: string | null;
  description: string | null;
  place: PlaceItem | null;
  persons: PersonShort[];
}

interface StoryItem {
  id: number;
  title: string;
  content: string;
  year: string | null;
  persons: PersonShort[];
}

defineProps<{
  persons?: PersonShort[];
}>();

const subTab = ref<'events' | 'stories' | 'places'>('events');
const loading = ref(true);
const error = ref<string | null>(null);
const saving = ref(false);

const events = ref<EventItem[]>([]);
const stories = ref<StoryItem[]>([]);
const places = ref<PlaceItem[]>([]);

// Состояние редактирования
const editingType = ref<'event' | 'story' | 'place' | null>(null);
const editingId = ref<number | null>(null);

// Поля события
const evTitle = ref('');
const evDate = ref('');
const evPlaceId = ref<number | null>(null);
const evDescription = ref('');
const evPersonIds = ref<number[]>([]);

// Поля истории
const stTitle = ref('');
const stYear = ref('');
const stContent = ref('');
const stPersonIds = ref<number[]>([]);

// Поля места
const plName = ref('');
const plRegion = ref('');
const plDescription = ref('');

async function loadAll() {
  loading.value = true;
  error.value = null;
  try {
    const [evRes, stRes, plRes] = await Promise.all([
      axios.get<EventItem[]>(`${API}/archive/events`),
      axios.get<StoryItem[]>(`${API}/archive/stories`),
      axios.get<PlaceItem[]>(`${API}/archive/places`),
    ]);
    events.value = evRes.data;
    stories.value = stRes.data;
    places.value = plRes.data;
  } catch (e) {
    error.value =
      axios.isAxiosError(e) && !e.response
        ? 'Нет связи с сервером'
        : 'Не удалось загрузить хронику';
    console.error('Ошибка загрузки хроники:', e);
  } finally {
    loading.value = false;
  }
}

function togglePerson(list: number[], id: number) {
  const idx = list.indexOf(id);
  if (idx === -1) list.push(id);
  else list.splice(idx, 1);
}

function openEditEvent(ev: EventItem) {
  editingType.value = 'event';
  editingId.value = ev.id;
  evTitle.value = ev.title;
  evDate.value = ev.date ?? '';
  evPlaceId.value = ev.place?.id ?? null;
  evDescription.value = ev.description ?? '';
  evPersonIds.value = ev.persons.map((p) => p.id);
}

function openEditStory(st: StoryItem) {
  editingType.value = 'story';
  editingId.value = st.id;
  stTitle.value = st.title;
  stYear.value = st.year ?? '';
  stContent.value = st.content;
  stPersonIds.value = st.persons.map((p) => p.id);
}

function openEditPlace(pl: PlaceItem) {
  editingType.value = 'place';
  editingId.value = pl.id;
  plName.value = pl.name;
  plRegion.value = pl.region ?? '';
  plDescription.value = pl.description ?? '';
}

function closeEdit() {
  editingType.value = null;
  editingId.value = null;
}

async function saveEvent() {
  if (!editingId.value || !evTitle.value.trim()) return;
  saving.value = true;
  try {
    await axios.put(`${API}/archive/events/${editingId.value}`, {
      title: evTitle.value.trim(),
      date: evDate.value || null,
      placeId: evPlaceId.value,
      description: evDescription.value.trim() || null,
      personIds: evPersonIds.value,
    });
    closeEdit();
    await loadAll();
  } catch (e) {
    alert('Не удалось сохранить событие');
    console.error(e);
  } finally {
    saving.value = false;
  }
}

async function saveStory() {
  if (!editingId.value || !stTitle.value.trim() || !stContent.value.trim()) return;
  saving.value = true;
  try {
    await axios.put(`${API}/archive/stories/${editingId.value}`, {
      title: stTitle.value.trim(),
      year: stYear.value.trim() || null,
      content: stContent.value.trim(),
      personIds: stPersonIds.value,
    });
    closeEdit();
    await loadAll();
  } catch (e) {
    alert('Не удалось сохранить историю');
    console.error(e);
  } finally {
    saving.value = false;
  }
}

async function savePlace() {
  if (!editingId.value || !plName.value.trim()) return;
  saving.value = true;
  try {
    await axios.put(`${API}/archive/places/${editingId.value}`, {
      name: plName.value.trim(),
      region: plRegion.value.trim() || null,
      description: plDescription.value.trim() || null,
    });
    closeEdit();
    await loadAll();
  } catch (e) {
    alert('Не удалось сохранить место');
    console.error(e);
  } finally {
    saving.value = false;
  }
}

async function deleteEvent(id: number) {
  await axios.delete(`${API}/archive/events/${id}`);
  events.value = events.value.filter((item) => item.id !== id);
}

async function deleteStory(id: number) {
  await axios.delete(`${API}/archive/stories/${id}`);
  stories.value = stories.value.filter((item) => item.id !== id);
}

async function deletePlace(id: number) {
  await axios.delete(`${API}/archive/places/${id}`);
  places.value = places.value.filter((item) => item.id !== id);
}

defineExpose({ loadAll });
onMounted(loadAll);
</script>
<template>
  <div class="chronicle">
    <div class="sub-tabs">
      <button
        type="button"
        :class="['sub-pill', { active: subTab === 'events' }]"
        @click="subTab = 'events'"
      >
        События ({{ events.length }})
      </button>
      <button
        type="button"
        :class="['sub-pill', { active: subTab === 'stories' }]"
        @click="subTab = 'stories'"
      >
        Истории ({{ stories.length }})
      </button>
      <button
        type="button"
        :class="['sub-pill', { active: subTab === 'places' }]"
        @click="subTab = 'places'"
      >
        Места ({{ places.length }})
      </button>
    </div>

    <p v-if="loading" class="muted-state">Загрузка хроники…</p>
    <ErrorState v-else-if="error" :message="error" @retry="loadAll" />

    <!-- Подвкладка 1: События -->
    <div v-else-if="subTab === 'events'" class="timeline-list">
      <div v-if="events.length === 0" class="empty-box">
        Событий пока нет. Нажмите <strong>«+ Добавить → Событие»</strong> в правом верхнем углу.
      </div>

      <article v-for="ev in events" :key="ev.id" class="timeline-card">
        <div class="tl-left">
          <span class="tl-date">{{ ev.date || 'Дата не указана' }}</span>
          <span class="tl-dot"></span>
        </div>

        <div class="tl-body">
          <div class="card-top">
            <h3>{{ ev.title }}</h3>
            <div class="card-btns">
              <button type="button" class="ico-btn" title="Редактировать" @click="openEditEvent(ev)">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" /></svg>
              </button>
              <button type="button" class="ico-btn del" title="Удалить" @click="deleteEvent(ev.id)">
                ✕
              </button>
            </div>
          </div>

          <div v-if="ev.place" class="place-tag">
            📍 {{ ev.place.name }}{{ ev.place.region ? `, ${ev.place.region}` : '' }}
          </div>

          <p v-if="ev.description" class="desc">{{ ev.description }}</p>

          <div v-if="ev.persons.length" class="person-tags">
            <span v-for="p in ev.persons" :key="p.id" class="p-tag">{{ p.name }}</span>
          </div>
        </div>
      </article>
    </div>

    <!-- Подвкладка 2: Истории -->
    <div v-else-if="subTab === 'stories'" class="cards-grid">
      <div v-if="stories.length === 0" class="empty-box">
        Семейных историй пока нет. Нажмите <strong>«+ Добавить → Историю»</strong>, чтобы записать первую.
      </div>

      <article v-for="st in stories" :key="st.id" class="archive-card">
        <div class="card-top">
          <div>
            <span v-if="st.year" class="year-label">{{ st.year }}</span>
            <h3>{{ st.title }}</h3>
          </div>
          <div class="card-btns">
            <button type="button" class="ico-btn" title="Редактировать" @click="openEditStory(st)">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" /></svg>
            </button>
            <button type="button" class="ico-btn del" title="Удалить" @click="deleteStory(st.id)">
              ✕
            </button>
          </div>
        </div>

        <p class="story-text">{{ st.content }}</p>

        <div v-if="st.persons.length" class="person-tags">
          <span v-for="p in st.persons" :key="p.id" class="p-tag">{{ p.name }}</span>
        </div>
      </article>
    </div>

    <!-- Подвкладка 3: Места -->
    <div v-else class="cards-grid">
      <div v-if="places.length === 0" class="empty-box">
        Мест пока нет. Нажмите <strong>«+ Добавить → Место»</strong>, чтобы отметить географию рода.
      </div>

      <article v-for="pl in places" :key="pl.id" class="archive-card">
        <div class="card-top">
          <div>
            <h3>{{ pl.name }}</h3>
            <span v-if="pl.region" class="region-sub">{{ pl.region }}</span>
          </div>
          <div class="card-btns">
            <button type="button" class="ico-btn" title="Редактировать" @click="openEditPlace(pl)">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" /></svg>
            </button>
            <button type="button" class="ico-btn del" title="Удалить" @click="deletePlace(pl.id)">
              ✕
            </button>
          </div>
        </div>

        <p v-if="pl.description" class="desc">{{ pl.description }}</p>

        <div class="place-footer">
          Связанных событий: {{ pl._count?.events ?? 0 }}
        </div>
      </article>
    </div>

    <!-- Модальные окна редактирования -->
    <Teleport to="body">
      <Transition name="modal-fade">
        <div v-if="editingType === 'event'" class="qc-modal-overlay" @click.self="closeEdit">
          <div class="qc-modal" role="dialog" aria-modal="true">
            <div class="qc-modal-head">
              <h3>Редактировать событие</h3>
              <button type="button" class="qc-close-x" @click="closeEdit">✕</button>
            </div>
            <form @submit.prevent="saveEvent">
              <label class="qc-label">
                Название события
                <input v-model="evTitle" type="text" required />
              </label>

              <div class="qc-grid-2">
                <label class="qc-label">
                  Дата
                  <input v-model="evDate" type="date" />
                </label>
                <label class="qc-label">
                  Место
                  <select v-model="evPlaceId">
                    <option :value="null">Не выбрано</option>
                    <option v-for="pl in places" :key="pl.id" :value="pl.id">
                      {{ pl.name }}{{ pl.region ? ` (${pl.region})` : '' }}
                    </option>
                  </select>
                </label>
              </div>

              <label class="qc-label">
                Описание
                <textarea v-model="evDescription" rows="3"></textarea>
              </label>

              <div v-if="persons?.length" class="qc-chips-field">
                <span class="qc-field-lbl">Связанные персоны</span>
                <div class="qc-chips-wrap">
                  <button
                    v-for="p in persons"
                    :key="p.id"
                    type="button"
                    :class="['qc-chip', { selected: evPersonIds.includes(p.id) }]"
                    @click="togglePerson(evPersonIds, p.id)"
                  >
                    {{ p.name }}
                  </button>
                </div>
              </div>

              <div class="qc-buttons">
                <button type="button" @click="closeEdit">Отмена</button>
                <button type="submit" class="primary" :disabled="saving">Сохранить</button>
              </div>
            </form>
          </div>
        </div>
      </Transition>

      <Transition name="modal-fade">
        <div v-if="editingType === 'story'" class="qc-modal-overlay" @click.self="closeEdit">
          <div class="qc-modal" role="dialog" aria-modal="true">
            <div class="qc-modal-head">
              <h3>Редактировать историю</h3>
              <button type="button" class="qc-close-x" @click="closeEdit">✕</button>
            </div>
            <form @submit.prevent="saveStory">
              <div class="qc-grid-2">
                <label class="qc-label">
                  Заголовок
                  <input v-model="stTitle" type="text" required />
                </label>
                <label class="qc-label">
                  Год или период
                  <input v-model="stYear" type="text" />
                </label>
              </div>

              <label class="qc-label">
                Текст истории
                <textarea v-model="stContent" rows="5" required></textarea>
              </label>

              <div v-if="persons?.length" class="qc-chips-field">
                <span class="qc-field-lbl">Участники истории</span>
                <div class="qc-chips-wrap">
                  <button
                    v-for="p in persons"
                    :key="p.id"
                    type="button"
                    :class="['qc-chip', { selected: stPersonIds.includes(p.id) }]"
                    @click="togglePerson(stPersonIds, p.id)"
                  >
                    {{ p.name }}
                  </button>
                </div>
              </div>

              <div class="qc-buttons">
                <button type="button" @click="closeEdit">Отмена</button>
                <button type="submit" class="primary" :disabled="saving">Сохранить</button>
              </div>
            </form>
          </div>
        </div>
      </Transition>

      <Transition name="modal-fade">
        <div v-if="editingType === 'place'" class="qc-modal-overlay" @click.self="closeEdit">
          <div class="qc-modal" role="dialog" aria-modal="true">
            <div class="qc-modal-head">
              <h3>Редактировать место</h3>
              <button type="button" class="qc-close-x" @click="closeEdit">✕</button>
            </div>
            <form @submit.prevent="savePlace">
              <label class="qc-label">
                Название населённого пункта или адреса
                <input v-model="plName" type="text" required />
              </label>

              <label class="qc-label">
                Регион / Страна
                <input v-model="plRegion" type="text" />
              </label>

              <label class="qc-label">
                Чем связано с семьёй
                <textarea v-model="plDescription" rows="3"></textarea>
              </label>
                          <div class="qc-buttons">
                <button type="button" @click="closeEdit">Отмена</button>
                <button type="submit" class="primary" :disabled="saving">Сохранить</button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.chronicle {
  max-width: 960px;
  margin: 0 auto;
  padding: 8px 0 32px;
}

.sub-tabs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 22px;
}

.sub-pill {
  padding: 8px 16px;
  font-size: 13px;
  font-weight: 500;
  border-radius: 999px;
  border: 1px solid var(--border-input);
  background: var(--bg-secondary);
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.15s;
}
.sub-pill:hover {
  color: var(--text-primary);
  border-color: var(--border-strong);
}
.sub-pill.active {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--on-accent);
}

.muted-state,
.empty-box {
  padding: 36px 20px;
  text-align: center;
  font-size: 14px;
  color: var(--text-muted);
  background: var(--bg-secondary);
  border: 1px dashed var(--border-color);
  border-radius: var(--radius-lg);
}

.timeline-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.timeline-card {
  display: grid;
  grid-template-columns: 140px 1fr;
  gap: 18px;
  align-items: stretch;
}
@media (max-width: 640px) {
  .timeline-card {
    grid-template-columns: 1fr;
    gap: 8px;
  }
}

.tl-left {
  position: relative;
  display: flex;
  align-items: flex-start;
  justify-content: flex-end;
  padding-top: 16px;
  padding-right: 18px;
  border-right: 1px solid var(--border-color);
}
@media (max-width: 640px) {
  .tl-left {
    justify-content: flex-start;
    border-right: none;
    padding: 0;
  }
}

.tl-date {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary);
  font-variant-numeric: tabular-nums;
}

.tl-dot {
  position: absolute;
  right: -5px;
  top: 20px;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--accent);
}
@media (max-width: 640px) {
  .tl-dot { display: none; }
}

.tl-body,
.archive-card {
  background: var(--bg-secondary);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 18px 20px;
  transition: border-color 0.2s;
}
.tl-body:hover,
.archive-card:hover {
  border-color: var(--border-strong);
}

.cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
  gap: 16px;
}

.card-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 8px;
}

.card-btns {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

h3 {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
  color: var(--text-primary);
}

.year-label {
  display: inline-block;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-muted);
  margin-bottom: 4px;
  font-variant-numeric: tabular-nums;
}

.region-sub {
  display: block;
  font-size: 12px;
  color: var(--text-muted);
  margin-top: 2px;
}

.place-tag {
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 8px;
}

.desc,
.story-text {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: var(--text-secondary);
  white-space: pre-line;
}

.person-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 14px;
}

.p-tag {
  font-size: 12px;
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--bg-elevated);
  border: 1px solid var(--border-color);
  color: var(--text-primary);
}

.place-footer {
  margin-top: 14px;
  padding-top: 10px;
  border-top: 1px solid var(--border-color);
  font-size: 12px;
  color: var(--text-muted);
}

.ico-btn {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-muted);
  font-size: 12px;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: color 0.15s, border-color 0.15s, background-color 0.15s;
}
.ico-btn svg {
  width: 14px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.ico-btn:hover {
  color: var(--text-primary);
  border-color: var(--border-input);
  background: var(--bg-elevated);
}
.ico-btn.del:hover {
  color: var(--danger);
}
</style>
