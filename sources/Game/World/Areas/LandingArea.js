import * as THREE from 'three/webgpu'
import { color, float, Fn, instancedArray, mix, normalWorld, positionGeometry, step, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl'
import { FontLoader } from 'three/addons/loaders/FontLoader.js'
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js'
import { Inputs } from '../../Inputs/Inputs.js'
import { InteractivePoints } from '../../InteractivePoints.js'
import { Area } from './Area.js'
import gsap from 'gsap'
import { MeshDefaultMaterial } from '../../Materials/MeshDefaultMaterial.js'

export class LandingArea extends Area
{
    constructor(model)
    {
        super(model)

        this.localTime = uniform(0)

        this.setLetters()
        this.setKiosk()
        this.setControls()
        this.setBonfire()
        this.setAchievement()
    }

    setLetters()
    {
        this.birthdayMeshes = []

        const references = this.references.items.get('letters')

        // Use one original letter as the canonical reference for rotation/size/orientation.
        const sample = references[0]
        const sampleBox = new THREE.Box3().setFromObject(sample)
        const sampleSize = new THREE.Vector3()
        sampleBox.getSize(sampleSize)
        const letterHeight = sampleSize.y          // ~ height of a single letter
        const letterDepth = Math.min(sampleSize.x, sampleSize.z)  // thinner of the two — letter thickness

        // Center of the whole BRUNO SIMON cluster (XZ position, ground Y from sample)
        const clusterBox = new THREE.Box3()
        for(const reference of references)
            clusterBox.union(new THREE.Box3().setFromObject(reference))
        const center = new THREE.Vector3()
        clusterBox.getCenter(center)
        center.y = sampleBox.min.y // sit letters on the same ground level as originals

        // World rotation of the original letter row — copy onto our new meshes
        const sampleQuat = new THREE.Quaternion()
        sample.getWorldQuaternion(sampleQuat)

        console.log('[BIRTHDAY] sample size:', sampleSize.toArray(), 'cluster center:', center.toArray(), 'letterHeight:', letterHeight, 'count:', references.length)

        // Hide originals + disable their physics colliders
        for(const reference of references)
        {
            reference.visible = false
            const physical = reference.userData.object.physical
            try { physical.colliders[0].setEnabled(false) } catch(e) {}
        }

        // Build new 3D text where the originals were
        const loader = new FontLoader()
        loader.load('/fonts/helvetiker_bold.typeface.json', (font) =>
        {
            const buildLine = (str, lineIndex) =>
            {
                const geometry = new TextGeometry(str, {
                    font,
                    size: letterHeight * 0.9,
                    depth: letterDepth * 0.6,
                    curveSegments: 6,
                    bevelEnabled: true,
                    bevelThickness: 0.03,
                    bevelSize: 0.02,
                    bevelSegments: 2,
                })
                // Move geometry so origin is at bottom-front-center of the text
                geometry.computeBoundingBox()
                const bb = geometry.boundingBox
                const offsetX = -(bb.max.x + bb.min.x) / 2  // center along X (text length)
                const offsetY = -bb.min.y                    // bottom at y=0
                const offsetZ = -(bb.max.z + bb.min.z) / 2  // center thickness
                geometry.translate(offsetX, offsetY, offsetZ)

                const material = new THREE.MeshStandardMaterial({
                    color: 0xff66aa,
                    metalness: 0.2,
                    roughness: 0.5,
                    emissive: 0x441133,
                })
                const mesh = new THREE.Mesh(geometry, material)
                // Apply same world rotation as original letters (so text stands up correctly)
                mesh.quaternion.copy(sampleQuat)
                mesh.position.copy(center)
                // Stack lines vertically (lineIndex 0 = bottom, 1 = top)
                mesh.position.y += lineIndex * letterHeight * 1.15
                mesh.name = 'birthdayText:' + str
                mesh.visible = false
                this.game.scene.add(mesh)
                this.birthdayMeshes.push(mesh)
                return mesh
            }

            buildLine('ISHITA', 0)          // bottom line
            buildLine('HAPPY BIRTHDAY', 1)  // top line
        }, undefined, (err) => console.error('[BIRTHDAY] font load failed:', err))
    }

    setKiosk()
    {
        // Interactive point
        const interactivePoint = this.game.interactivePoints.create(
            this.references.items.get('kioskInteractivePoint')[0].position,
            'Map',
            InteractivePoints.ALIGN_RIGHT,
            InteractivePoints.STATE_CONCEALED,
            () =>
            {
                this.game.inputs.interactiveButtons.clearItems()
                this.game.modals.open('map')
                // interactivePoint.hide()
            },
            () =>
            {
                this.game.inputs.interactiveButtons.addItems(['interact'])
            },
            () =>
            {
                this.game.inputs.interactiveButtons.removeItems(['interact'])
            },
            () =>
            {
                this.game.inputs.interactiveButtons.removeItems(['interact'])
            }
        )

        // this.game.map.items.get('map').events.on('close', () =>
        // {
        //     interactivePoint.show()
        // })
    }

    setControls()
    {
        // Interactive point
        const interactivePoint = this.game.interactivePoints.create(
            this.references.items.get('controlsInteractivePoint')[0].position,
            'Controls',
            InteractivePoints.ALIGN_RIGHT,
            InteractivePoints.STATE_CONCEALED,
            () =>
            {
                this.game.inputs.interactiveButtons.clearItems()
                this.game.menu.open('controls')
                interactivePoint.hide()
            },
            () =>
            {
                this.game.inputs.interactiveButtons.addItems(['interact'])
            },
            () =>
            {
                this.game.inputs.interactiveButtons.removeItems(['interact'])
            },
            () =>
            {
                this.game.inputs.interactiveButtons.removeItems(['interact'])
            }
        )

        // Menu instance
        const menuInstance = this.game.menu.items.get('controls')

        menuInstance.events.on('close', () =>
        {
            interactivePoint.show()
        })

        menuInstance.events.on('open', () =>
        {
            if(this.game.inputs.mode === Inputs.MODE_GAMEPAD)
                menuInstance.tabs.goTo('gamepad')
            else if(this.game.inputs.mode === Inputs.MODE_MOUSEKEYBOARD)
                menuInstance.tabs.goTo('mouse-keyboard')
            else if(this.game.inputs.mode === Inputs.MODE_TOUCH)
                menuInstance.tabs.goTo('touch')
        })
    }

    setBonfire()
    {
        const position = this.references.items.get('bonfireHashes')[0].position

        // Particles
        let particles = null
        {
            const emissiveMaterial = this.game.materials.getFromName('emissiveOrangeRadialGradient')
    
            const count = 30
            const elevation = uniform(5)
            const positions = new Float32Array(count * 3)
            const scales = new Float32Array(count)
    
    
            for(let i = 0; i < count; i++)
            {
                const i3 = i * 3
    
                const angle = Math.PI * 2 * Math.random()
                const radius = Math.pow(Math.random(), 1.5) * 1
                positions[i3 + 0] = Math.cos(angle) * radius
                positions[i3 + 1] = Math.random()
                positions[i3 + 2] = Math.sin(angle) * radius
    
                scales[i] = 0.02 + Math.random() * 0.06
            }
            
            const positionAttribute = instancedArray(positions, 'vec3').toAttribute()
            const scaleAttribute = instancedArray(scales, 'float').toAttribute()
    
            const material = new THREE.SpriteNodeMaterial()
            material.outputNode = emissiveMaterial.outputNode
    
            const progress = float(0).toVar()
    
            material.positionNode = Fn(() =>
            {
                const newPosition = positionAttribute.toVar()
                progress.assign(newPosition.y.add(this.localTime.mul(newPosition.y)).fract())
    
                newPosition.y.assign(progress.mul(elevation))
                newPosition.xz.addAssign(this.game.wind.direction.mul(progress))
    
                const progressHide = step(0.8, progress).mul(100)
                newPosition.y.addAssign(progressHide)
                
                return newPosition
            })()
            material.scaleNode = Fn(() =>
            {
                const progressScale = progress.remapClamp(0.5, 1, 1, 0)
                return scaleAttribute.mul(progressScale)
            })()
    
            const geometry = new THREE.CircleGeometry(0.5, 8)
    
            particles = new THREE.Mesh(geometry, material)
            particles.visible = false
            particles.position.copy(position)
            particles.count = count
            this.game.scene.add(particles)
        }

        // Hashes
        {
            const alphaNode = Fn(() =>
            {
                const baseUv = uv(1)
                const distanceToCenter = baseUv.sub(0.5).length()
    
                const voronoi = texture(
                    this.game.noises.voronoi,
                    baseUv
                ).g
    
                voronoi.subAssign(distanceToCenter.remap(0, 0.5, 0.3, 0))
    
                return voronoi
            })()
    
            const material = new MeshDefaultMaterial({
                colorNode: color(0x6F6A87),
                alphaNode: alphaNode,
                hasWater: false,
                hasLightBounce: false
            })
    
            const mesh = this.references.items.get('bonfireHashes')[0]
            mesh.material = material
        }

        // Burn
        const burn = this.references.items.get('bonfireBurn')[0]
        burn.visible = false

        // Interactive point
        this.game.interactivePoints.create(
            this.references.items.get('bonfireInteractivePoint')[0].position,
            'Res(e)t',
            InteractivePoints.ALIGN_RIGHT,
            InteractivePoints.STATE_CONCEALED,
            () =>
            {
                this.game.reset()

                gsap.delayedCall(2, () =>
                {
                    // Bonfire
                    particles.visible = true
                    burn.visible = true
                    this.game.ticker.wait(2, () =>
                    {
                        particles.geometry.boundingSphere.center.y = 2
                        particles.geometry.boundingSphere.radius = 2
                    })

                    // Sound
                    this.game.audio.groups.get('campfire').items[0].positions.push(position)
                })
            },
            () =>
            {
                this.game.inputs.interactiveButtons.addItems(['interact'])
            },
            () =>
            {
                this.game.inputs.interactiveButtons.removeItems(['interact'])
            },
            () =>
            {
                this.game.inputs.interactiveButtons.removeItems(['interact'])
            }
        )
    }

    setAchievement()
    {
        this.events.on('boundingIn', () =>
        {
            this.game.achievements.setProgress('areas', 'landing')
        })
        this.events.on('boundingOut', () =>
        {
            this.game.achievements.setProgress('landingLeave', 1)
        })
    }

    update()
    {
        this.localTime.value += this.game.ticker.deltaScaled * 0.1

        if(this.birthdayMeshes.length > 0 && this.game.reveal.step >= 2)
        {
            for(const mesh of this.birthdayMeshes)
                mesh.visible = true
            this.birthdayMeshes = []
        }
    }
}