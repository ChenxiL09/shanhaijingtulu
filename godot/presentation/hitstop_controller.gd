class_name HitstopController
extends Node

# Pausing actor subtrees also pauses their bound tweens. The UI and director keep ticking.
var actors: Array[Node] = []
var remaining := 0.0

func trigger(seconds: float) -> void:
	remaining = maxf(remaining,seconds)
	for actor in actors:
		actor.process_mode = Node.PROCESS_MODE_DISABLED

func _process(dt: float) -> void:
	if remaining <= 0: return
	remaining -= dt
	if remaining <= 0:
		for actor in actors:
			actor.process_mode = Node.PROCESS_MODE_INHERIT
