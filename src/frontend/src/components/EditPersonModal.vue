<script setup lang="ts">
import { ref, watch } from 'vue';
import { API_URL as API } from '../api';

interface Person {
  id: number;
  name: string;
  birthDate: string | null;
  deathDate?: string | null;
  birthPlace?: string | null;
  bio?: string | null;
  parentId: number | null;
  parent2Id: number | null;
  photoUrl: string | null;
}

interface DocumentItem {
  id: number;
  personId: number;
  url: string;
  title: string | null;
  year: string | null;
  createdAt: string;
}

const props = defineProps<{
  person: Person | null;
  allPersons: Person[];
}>();

const emit = defineEmits<{
  (e: 'save', data: {
    id: number;
    name: string;
    birthDate: string | null;
    deathDate: string | null;
    birthPlace: string | null;
    bio: string | null;
    parentId: number | null;
    parent2Id: number | null;
  }): void;
  (e: 'close'): void;
  (e: 'photo', data: { id: number; file: File }): void;
}>();

const modalTab = ref<'info' | 'docs'>('info');

const name = ref('');
const birthDate = ref('');
const deathDate = ref('');
const birthPlace = ref('');
const bio = ref('');
const parentId = ref<number | null>(null);
const parent2Id = ref<number | null>(null);
const newPhoto = ref<File | null>(null);

// Архивные документы и фото
const documents = ref<DocumentItem[]>([]);
const docTitle = ref('');
const docYear = ref('');
const docFile = ref<File | null>(null);
const uploadingDoc = ref(false);
const previewDoc = ref<DocumentItem | null>(null);

async function fetchDocuments(personId: number) {
  try {
    const res = await fetch(`${API}/persons/${personId}/documents`);
    if (res.ok) {
      documents.value = await res.json();
    }
  } catch (e) {
    console.error('Ошибка загрузки документов:', e);
  }
}

watch(
  () => props.person,
  (p) => {
    if (p) {
      modalTab.value = 'info';
      name.value = p.name;
      birthDate.value = p.birthDate ?? '';
      deathDate.value = p.deathDate ?? '';
      birthPlace.value = p.birthPlace ?? '';
      bio.value = p.bio ?? '';
      parentId.value = p.parentId;
      parent2Id.value = p.parent2Id;
      newPhoto.value = null;
      docTitle.value = '';
      docYear.value = '';
      docFile.value = null;
      previewDoc.value = null;
      fetchDocuments(p.id);
    }
  },
  { immediate: true }
);

function availableParents(): Person[] {
  if (!props.person) return [];
  const descendants = new Set<number>([props.person.id]);
  let added = true;
  while (added) {
    added = false;
    for (const p of props.allPersons) {
      if (descendants.has(p.id)) continue;
      if (
        (p.parentId && descendants.has(p.parentId)) ||
        (p.parent2Id && descendants.has(p.parent2Id))
      ) {
        descendants.add(p.id);
        added = true;
      }
    }
  }
  return props.allPersons.filter((p) => !descendants.has(p.id));
}

function onPhotoSelect(event: Event) {
  const input = event.target as HTMLInputElement;
  if (input.files && input.files[0]) {
    newPhoto.value = input.files[0];
  }
}

function onDocSelect(event: Event) {
  const input = event.target as HTMLInputElement;
  if (input.files && input.files[0]) {
    docFile.value = input.files[0];
  }
}

async function uploadDocument() {
  if (!props.person || !docFile.value) return;

  const formData = new FormData();
  formData.append('document', docFile.value);
  if (docTitle.value.trim()) formData.append('title', docTitle.value.trim());
  if (docYear.value.trim()) formData.append('year', docYear.value.trim());

  uploadingDoc.value = true;
  try {
    const res = await fetch(`${API}/persons/${props.person.id}/documents`, {
      method: 'POST',
      body: formData,
    });
    if (res.ok) {
      docTitle.value = '';
      docYear.value = '';
      docFile.value = null;
      await fetchDocuments(props.person.id);
    }
  } finally {
    uploadingDoc.value = false;
  }
}

async function deleteDocument(docId: number) {
  if (!props.person) return;
  const res = await fetch(`${API}/persons/${props.person.id}/documents/${docId}`, {
    method: 'DELETE',
  });
  if (res.ok) {
    documents.value = documents.value.filter((d) => d.id !== docId);
    if (previewDoc.value?.id === docId) previewDoc.value = null;
  }
}

function isImageFile(url: string): boolean {
  return /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(url);
}

function onSave() {
  if (!props.person || !name.value.trim()) return;

  if (newPhoto.value) {
    emit('photo', { id: props.person.id, file: newPhoto.value });
  }

  emit('save', {
    id: props.person.id,
    name: name.value.trim(),
    birthDate: birthDate.value || null,
    deathDate: deathDate.value || null,
    birthPlace: birthPlace.value.trim() || null,
    bio: bio.value.trim() || null,
    parentId: parentId.value,
    parent2Id: parent2Id.value,
  });
}
</script>
<template>
  <Transition name="modal-fade">
    <div v-if="person" class="modal-overlay" @click.self="emit('close')">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="edit-title">
        <div class="modal-head">
          <h2 id="edit-title">{{ person.name }}</h2>
          <button type="button" class="close-x" @click="emit('close')" aria-label="Закрыть">✕</button>
        </div>

        <div class="modal-tabs" role="tablist">
          <button
            type="button"
            :class="['m-tab', { active: modalTab === 'info' }]"
            @click="modalTab = 'info'"
          >
            Карточка и биография
          </button>
          <button
            type="button"
            :class="['m-tab', { active: modalTab === 'docs' }]"
            @click="modalTab = 'docs'"
          >
            Архив документов
            <span v-if="documents.length" class="badge">{{ documents.length }}</span>
          </button>
        </div>

        <!-- Вкладка 1: Данные, биография, связи -->
        <form v-if="modalTab === 'info'" @submit.prevent="onSave">
          <label>
            Имя
            <input v-model="name" type="text" required />
          </label>

          <div class="grid-2">
            <label>
              Дата рождения
              <input v-model="birthDate" type="date" />
            </label>

            <label>
              Дата смерти
              <input v-model="deathDate" type="date" />
            </label>
          </div>

          <label>
            Место рождения
            <input
              v-model="birthPlace"
              type="text"
              placeholder="г. Красноярск, Енисейская губерния..."
            />
          </label>

          <div class="grid-2">
            <label>
              Родитель 1
              <select v-model="parentId">
                <option :value="null">Не указан</option>
                <option
                  v-for="p in availableParents()"
                  :key="p.id"
                  :value="p.id"
                  :disabled="p.id === parent2Id"
                >
                  {{ p.name }}
                </option>
              </select>
            </label>

            <label>
              Родитель 2
              <select v-model="parent2Id">
                <option :value="null">Не указан</option>
                <option
                  v-for="p in availableParents()"
                  :key="p.id"
                  :value="p.id"
                  :disabled="p.id === parentId"
                >
                  {{ p.name }}
                </option>
              </select>
            </label>
          </div>

          <label>
            Биография и заметки
            <textarea
              v-model="bio"
              rows="3"
              placeholder="История жизни, профессия, важные события и воспоминания..."
            ></textarea>
          </label>

          <label>
            Портрет (обновить фото)
            <input type="file" accept="image/*" @change="onPhotoSelect" />
          </label>

          <div class="buttons">
            <button type="button" @click="emit('close')">Отмена</button>
            <button type="submit" class="primary">Сохранить</button>
          </div>
        </form>

        <!-- Вкладка 2: Архивные документы и фотографии -->
        <div v-else class="docs-section">
          <div class="doc-upload-box">
            <div class="grid-2">
              <label>
                Название материала
                <input
                  v-model="docTitle"
                  type="text"
                  placeholder="Свидетельство, письмо, фото..."
                />
              </label>

              <label>
                Год (необязательно)
                <input v-model="docYear" type="text" maxlength="4" placeholder="1945" />
              </label>
            </div>

            <div class="doc-file-row">
              <input type="file" accept="image/*,.pdf" @change="onDocSelect" />
              <button
                type="button"
                class="primary"
                :disabled="!docFile || uploadingDoc"
                @click="uploadDocument"
              >
                {{ uploadingDoc ? 'Загрузка...' : 'Добавить в архив' }}
              </button>
            </div>
          </div>

          <div v-if="documents.length" class="docs-grid">
            <div v-for="doc in documents" :key="doc.id" class="doc-card">
              <div class="doc-thumb" @click="previewDoc = doc">
                <img
                  v-if="isImageFile(doc.url)"
                  :src="`${API}${doc.url}`"
                  :alt="doc.title || 'Документ'"
                />
                <span v-else class="pdf-tag">PDF</span>
              </div>
              <div class="doc-info">
                <div class="doc-name" :title="doc.title || 'Архивный материал'">
                  {{ doc.title || 'Архивный материал' }}
                </div>
                <div class="doc-bottom">
                  <span>{{ doc.year || 'Без года' }}</span>
                  <button
                    type="button"
                    class="doc-del"
                    title="Удалить"
                    @click.stop="deleteDocument(doc.id)"
                  >
                    ✕
                  </button>
                </div>
              </div>
            </div>
          </div>
          <p v-else class="empty-docs">
            Здесь можно хранить сканы старых писем, свидетельств, наград и семейных снимков.
          </p>

          <div class="buttons">
            <button type="button" @click="emit('close')">Закрыть</button>
          </div>
        </div>
      </div>

      <!-- Просмотр документа в полном размере -->
      <div v-if="previewDoc" class="lightbox" @click.self="previewDoc = null">
        <div class="lightbox-box">
          <div class="lightbox-top">
            <div>
              <strong>{{ previewDoc.title || 'Архивный документ' }}</strong>
              <span v-if="previewDoc.year"> · {{ previewDoc.year }}</span>
            </div>
            <button type="button" class="close-x" @click="previewDoc = null">✕</button>
          </div>
          <img
            v-if="isImageFile(previewDoc.url)"
            :src="`${API}${previewDoc.url}`"
            class="lightbox-img"
          />
          <iframe
            v-else
            :src="`${API}${previewDoc.url}`"
            class="lightbox-pdf"
          ></iframe>
        </div>
      </div>
    </div>
  </Transition>
</template>
<style scoped>
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(10, 10, 12, 0.55);
  backdrop-filter: blur(5px);
  -webkit-backdrop-filter: blur(5px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
  padding: 20px;
}
.modal {
  background: var(--bg-elevated);
  padding: 28px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  max-width: 560px;
  width: 100%;
  max-height: calc(100vh - 40px);
  overflow-y: auto;
  box-shadow: var(--shadow-lg);
  color: var(--text-primary);
  animation: modalIn 0.3s var(--ease);
}
@keyframes modalIn {
  from { opacity: 0; transform: translateY(14px) scale(0.95); }
  to { opacity: 1; transform: none; }
}

.modal-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}
h2 {
  margin: 0;
  font-size: 22px;
  line-height: 1.2;
  color: var(--text-primary);
}
.close-x {
  width: 32px;
  height: 32px;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  border: 1px solid var(--border-input);
  background: transparent;
  color: var(--text-secondary);
}

.modal-tabs {
  display: flex;
  gap: 18px;
  margin-bottom: 20px;
  border-bottom: 1px solid var(--border-color);
}
.m-tab {
  padding: 8px 2px 10px;
  margin-bottom: -1px;
  font-size: 14px;
  font-weight: 500;
  border: none;
  border-radius: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--text-secondary);
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.m-tab:hover {
  background: transparent;
  transform: none;
  color: var(--text-primary);
}
.m-tab.active {
  color: var(--accent);
  border-bottom-color: var(--accent);
}
.badge {
  font-size: 11px;
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--bg-tertiary);
  color: var(--text-primary);
}

.grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
@media (max-width: 520px) {
  .grid-2 { grid-template-columns: 1fr; }
}

label {
  display: block;
  margin-bottom: 14px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary);
}
input,
select,
textarea {
  display: block;
  width: 100%;
  margin-top: 6px;
  padding: 10px 12px;
  font-size: 14px;
  font-family: inherit;
  font-weight: 400;
  border: 1px solid var(--border-input);
  border-radius: var(--radius-sm);
  background: var(--bg-input);
  color: var(--text-primary);
  outline: none;
  transition: border-color 0.15s, box-shadow 0.15s;
}
textarea {
  resize: vertical;
  min-height: 76px;
  line-height: 1.5;
}
input:focus,
select:focus,
textarea:focus {
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--accent-ring);
}
input[type="file"] {
  padding: 8px;
  font-size: 13px;
}

.doc-upload-box {
  background: var(--bg-secondary);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: 14px;
  margin-bottom: 16px;
}
.doc-file-row {
  display: flex;
  gap: 10px;
  align-items: center;
}
.doc-file-row input[type="file"] {
  margin-top: 0;
  flex: 1;
}
.doc-file-row button {
  white-space: nowrap;
}

.docs-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(135px, 1fr));
  gap: 10px;
  margin-bottom: 12px;
}
.doc-card {
  background: var(--bg-secondary);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  overflow: hidden;
  transition: border-color 0.15s;
}
.doc-card:hover {
  border-color: var(--accent);
}
.doc-thumb {
  height: 92px;
  background: var(--bg-tertiary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.doc-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.pdf-tag {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.08em;
  padding: 4px 10px;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  color: var(--text-secondary);
}
.doc-info {
  padding: 8px 10px;
}
.doc-name {
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.doc-bottom {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 4px;
  font-size: 11px;
  color: var(--text-muted);
}
.doc-del {
  padding: 2px 5px;
  font-size: 11px;
  border: none;
  background: transparent;
  color: var(--text-muted);
}
.doc-del:hover {
  background: transparent;
  color: var(--danger);
  transform: none;
}
.empty-docs {
  font-size: 13px;
  color: var(--text-muted);
  text-align: center;
  padding: 20px 10px;
}

.buttons {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  margin-top: 22px;
}
button {
  position: relative;
  overflow: hidden;
  padding: 10px 20px;
  font-size: 14px;
  font-weight: 500;
  border-radius: 999px;
  border: 1px solid var(--border-input);
  background: transparent;
  color: var(--text-primary);
  transition: background-color 0.15s, border-color 0.15s, transform 0.25s var(--ease), box-shadow 0.25s;
}
button:hover:not(:disabled) {
  background: var(--bg-hover);
  transform: translateY(-2px);
}
button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
button.primary {
  background: var(--accent);
  color: var(--on-accent);
  border-color: var(--accent);
}
button.primary:hover:not(:disabled) {
  background: var(--accent-hover);
  border-color: var(--accent-hover);
  box-shadow: 0 8px 20px var(--accent-ring);
}
button.primary::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(110deg, transparent 30%, rgba(255, 255, 255, 0.3) 50%, transparent 70%);
  transform: translateX(-120%);
}
button.primary:hover:not(:disabled)::after {
  transform: translateX(120%);
  transition: transform 0.75s var(--ease);
}

.lightbox {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.85);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2100;
  padding: 24px;
}
.lightbox-box {
  background: var(--bg-elevated);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  max-width: 880px;
  width: 100%;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.lightbox-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 18px;
  border-bottom: 1px solid var(--border-color);
}
.lightbox-img {
  max-height: 78vh;
  object-fit: contain;
  background: #0a0a0a;
}
.lightbox-pdf {
  width: 100%;
  height: 78vh;
  border: none;
}

.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.15s;
}
.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}
</style>
