<!-- Decorative city plan with one delivery on its way. -->
<template>
  <svg viewBox="0 0 600 700" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden="true">
    <g class="fill-zinc-300 dark:fill-zinc-800">
      <template v-for="y in 6" :key="y">
        <rect
          v-for="x in 5"
          :key="x"
          :x="x * 124 - 112"
          :y="y * 118 - 106"
          width="100"
          height="94"
          rx="12"
          :opacity="(x * 3 + y * 5) % 4 ? 0.75 : 0.35"
        />
      </template>
    </g>
    <path
      d="M-20 600C150 560 180 470 330 455S520 330 640 300"
      class="stroke-sky-300 dark:stroke-sky-950"
      stroke-width="34"
      opacity=".7"
    />
    <path
      d="M130 424V360h124V242h248V130"
      stroke="#c8f250"
      stroke-width="7"
      stroke-linejoin="round"
      stroke-linecap="round"
    />
    <circle cx="130" cy="424" r="13" fill="#18181b" stroke="#c8f250" stroke-width="7" />
    <g transform="translate(502 130)">
      <path d="M0 0s-32-26-32-50a32 32 0 0 1 64 0C32-26 0 0 0 0z" fill="#c8f250" />
      <path
        d="m-15-58 15-8 15 8v17l-15 8-15-8zm0 0 15 8 15-8M0-50v17"
        stroke="#18181b"
        stroke-width="4"
        stroke-linejoin="round"
      />
    </g>
    <g class="van">
      <rect x="-19" y="-19" width="38" height="38" rx="11" fill="#fafafa" />
      <path d="M-11-6H3V6h-14zM3-2h5l4 4v4H3z" fill="#18181b" />
      <circle cx="-6" cy="7" r="3.2" fill="#18181b" stroke="#fafafa" stroke-width="1.5" />
      <circle cx="7" cy="7" r="3.2" fill="#18181b" stroke="#fafafa" stroke-width="1.5" />
    </g>
  </svg>
</template>

<style scoped>
.van {
  offset-path: path('M130 424V360h124V242h248V130');
  offset-rotate: 0deg;
  offset-distance: 55%;
}
@media (prefers-reduced-motion: no-preference) {
  .van {
    animation: drive 9s ease-in-out infinite alternate;
  }
  @keyframes drive {
    from {
      offset-distance: 6%;
    }
    to {
      offset-distance: 86%;
    }
  }
}
</style>
