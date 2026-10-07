workspace "Deployment Environment" "Infrastructure blueprint for Local Plans AWS deployment." {
    model {
        localPlansSystem = softwareSystem "Local Plans Digital System"
        govNotify = softwareSystem "Gov.uk Notify" "External API for magic link and notification delivery."

        deploymentEnvironment "Live" {
            awsCloud = deploymentNode "Local Plans AWS Cloud" "UK-South-1" "AWS Infrastructure" {
                vpcNode = deploymentNode "VPC" "10.0.0.0/16" "AWS VPC" {
                    publicSubnet = deploymentNode "Public Subnet" "API Perimeter" "AWS Subnet" {
                        wafGateway = infrastructureNode "WAF / API Gateway" "AWS Managed" "AWS Native"
                    }
                    privateSubnet = deploymentNode "Private Subnet" "Worker Tiers" "AWS Subnet" {
                        fargateCluster = deploymentNode "Fargate ECS Cluster" "Compute Engine" "AWS ECS" {
                            formRunnerInstance = infrastructureNode "Form Runner" "Hapi.js + @defra/forms-engine-plugin"
                            localPlansInstance = softwareSystemInstance localPlansSystem
                        }
                        rdsCluster = deploymentNode "Aurora Cluster" "PostGIS Tier" "AWS RDS" {
                            rdsInstance = infrastructureNode "Geospatial Data Warehouse" "PostgreSQL" "RDS"
                        }
                    }
                    cacheSubnet = deploymentNode "Cache Subnet" "Session Cache Tier" "AWS Subnet" {
                        redisCluster = deploymentNode "ElastiCache Cluster" "Redis" "AWS ElastiCache" {
                            sessionCache = infrastructureNode "Session Cache" "Redis via @hapi/catbox-redis"
                        }
                    }
                }
                sqsNode = deploymentNode "Messaging Tier" "Submission Queue" "AWS SQS" {
                    sqsQueue = infrastructureNode "Submission SQS Topic"
                }
            }

            # Deployment Element Relationships
            formRunnerInstance -> wafGateway "Pushes JSON Payload (POST)" "HTTPS/TLS 1.2+"
            formRunnerInstance -> sessionCache "Reads/writes form state" "Catbox/Redis"
            formRunnerInstance -> govNotify "Sends magic link email" "API/HTTPS"
            wafGateway -> sqsQueue "Enqueues Event" "SQS/IAM"
            sqsQueue -> localPlansInstance "Triggers Subscriber" "Taskiq-SQS"
            localPlansInstance -> rdsInstance "Persists Record" "SQL/SQLAlchemy"
        }
    }

    views {
        deployment * "Live" "IntegrationView" "physical distribution of components." {
            include *
            autoLayout lr
        }

        styles {
            element "Software System" {
                background #1168bd
                color #ffffff
            }
            element "Infrastructure Node" {
                shape RoundedBox
                background #999999
                color #ffffff
            }
        }
    }
}
