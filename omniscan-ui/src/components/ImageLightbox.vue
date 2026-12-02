<template>
	<Teleport to="body">
		<div
			v-if="isOpen"
			class="ilb-overlay"
			role="dialog"
			aria-modal="true"
			:aria-label="alt || 'Image viewer'"
			@click.self="close"
		>
			<!-- Toolbar -->
			<div class="ilb-toolbar">
				<div class="ilb-toolbar-group">
					<button class="ilb-tool-btn" :disabled="scale <= MIN_SCALE" aria-label="Zoom out" @click="zoom(-1)">
						<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="8" y1="11" x2="14" y2="11"/></svg>
					</button>
					<span class="ilb-zoom-label">{{ Math.round(scale * 100) }}%</span>
					<button class="ilb-tool-btn" :disabled="scale >= MAX_SCALE" aria-label="Zoom in" @click="zoom(1)">
						<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>
					</button>
					<button class="ilb-tool-btn" :disabled="scale === 1" aria-label="Reset zoom" @click="reset">
						<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
					</button>
				</div>
				<button class="ilb-tool-btn ilb-close" aria-label="Close" @click="close">
					<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
				</button>
			</div>

			<!-- Image stage -->
			<div
				class="ilb-stage"
				:class="{ 'ilb-stage--pannable': scale > 1 }"
				@wheel.prevent="onWheel"
				@dblclick="toggleZoom"
			>
				<img
					ref="imgEl"
					:src="src"
					:alt="alt"
					class="ilb-img"
					:style="{ transform: `translate(${pos.x}px, ${pos.y}px) scale(${scale})` }"
					draggable="false"
					@pointerdown="onPointerDown"
				/>
			</div>

			<p class="ilb-caption">{{ alt }}</p>
		</div>
	</Teleport>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'

const props = defineProps<{
	isOpen: boolean
	src: string
	alt?: string
}>()

const emit = defineEmits<{ (e: 'close'): void }>()

const MIN_SCALE = 1
const MAX_SCALE = 5
const ZOOM_STEP  = 0.5

const scale = ref(1)
const pos   = ref({ x: 0, y: 0 })
const imgEl = ref<HTMLImageElement | null>(null)

let dragStart: { x: number; y: number; px: number; py: number } | null = null

watch(
	() => props.isOpen,
	(open) => {
		if (open) {
			scale.value = 1
			pos.value = { x: 0, y: 0 }
			document.body.style.overflow = 'hidden'
		} else {
			document.body.style.overflow = ''
		}
	},
)

function close(): void {
	emit('close')
}

function reset(): void {
	scale.value = 1
	pos.value = { x: 0, y: 0 }
}

function zoom(direction: 1 | -1): void {
	const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale.value + direction * ZOOM_STEP))
	if (next === scale.value) return
	if (next === MIN_SCALE) reset()
	else scale.value = next
}

function toggleZoom(): void {
	if (scale.value > 1) reset()
	else scale.value = 2
}

function onWheel(ev: WheelEvent): void {
	zoom(ev.deltaY < 0 ? 1 : -1)
}

// Drag-to-pan (pointer events work for mouse + touch).
function onPointerDown(ev: PointerEvent): void {
	if (scale.value <= 1) return
	ev.preventDefault()
	dragStart = { x: ev.clientX, y: ev.clientY, px: pos.value.x, py: pos.value.y }
	imgEl.value?.setPointerCapture(ev.pointerId)
}

function onPointerMove(ev: PointerEvent): void {
	if (!dragStart) return
	pos.value = {
		x: dragStart.px + (ev.clientX - dragStart.x),
		y: dragStart.py + (ev.clientY - dragStart.y),
	}
}

function onPointerUp(): void {
	dragStart = null
}

function onKeydown(ev: KeyboardEvent): void {
	if (!props.isOpen) return
	if (ev.key === 'Escape') close()
	else if (ev.key === '+' || ev.key === '=') zoom(1)
	else if (ev.key === '-') zoom(-1)
	else if (ev.key === '0') reset()
}

onMounted(() => {
	window.addEventListener('keydown', onKeydown)
	window.addEventListener('pointermove', onPointerMove)
	window.addEventListener('pointerup', onPointerUp)
})

onUnmounted(() => {
	document.body.style.overflow = ''
	window.removeEventListener('keydown', onKeydown)
	window.removeEventListener('pointermove', onPointerMove)
	window.removeEventListener('pointerup', onPointerUp)
})
</script>

<style scoped>
.ilb-overlay {
	position: fixed;
	inset: 0;
	z-index: 2000;
	background: rgba(15, 23, 42, 0.92);
	display: flex;
	flex-direction: column;
}

.ilb-toolbar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 12px 16px;
}

.ilb-toolbar-group {
	display: flex;
	align-items: center;
	gap: 4px;
	background: rgba(255, 255, 255, 0.08);
	border-radius: 10px;
	padding: 4px;
}

.ilb-tool-btn {
	display: flex;
	align-items: center;
	justify-content: center;
	width: 38px;
	height: 38px;
	border: none;
	border-radius: 8px;
	background: transparent;
	color: #e2e8f0;
	cursor: pointer;
	transition: background 0.12s, color 0.12s;
}
.ilb-tool-btn:hover:not(:disabled) { background: rgba(255, 255, 255, 0.15); }
.ilb-tool-btn:disabled { opacity: 0.35; cursor: not-allowed; }

.ilb-zoom-label {
	min-width: 48px;
	text-align: center;
	font-size: 0.78rem;
	font-weight: 600;
	color: #cbd5e1;
	user-select: none;
}

.ilb-close { background: rgba(220, 38, 38, 0.85); color: #fff; }
.ilb-close:hover { background: #dc2626; }

.ilb-stage {
	flex: 1;
	display: flex;
	align-items: center;
	justify-content: center;
	overflow: hidden;
	padding: 8px 24px;
}

.ilb-stage--pannable { cursor: grab; }
.ilb-stage--pannable:active { cursor: grabbing; }

.ilb-img {
	max-width: 100%;
	max-height: 100%;
	object-fit: contain;
	user-select: none;
	transition: transform 0.15s ease-out;
	will-change: transform;
}

/* While dragging, kill the transform transition for 1:1 pointer tracking. */
.ilb-img:active { transition: none; }

.ilb-caption {
	text-align: center;
	padding: 10px 24px 16px;
	font-size: 0.82rem;
	color: #94a3b8;
}
</style>
